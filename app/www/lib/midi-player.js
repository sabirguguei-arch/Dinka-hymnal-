/* ============================================================================
   Dinka SDA Hymnal — offline MIDI player.
   Own code written for this project (no third-party synth library bundled).
   - parseMidi(): minimal Standard MIDI File parser (format 0/1).
   - PianoSampler: plays notes from the bundled MIT-licensed FluidR3 piano
     samples (www/lib/piano-fluidr3.js, webaudiofontdata, MIT).
     Sample measurements (headless Chromium, 2026-12-03): the attack of every
     zone starts at ~0.002s, so playback starts at offset 0; the `anchor`
     field is intentionally ignored. loopStart/loopEnd (converted to seconds
     with the zone's own sampleRate) form the sustain loop.
   - MidiPlayer: load / play / pause / seek / stop with progress callbacks.
   Works fully offline: MIDI files + samples are bundled in the app.
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------------- Minimal Standard MIDI File parser ---------------- */
  function readVarLen(view, pos) {
    var value = 0, b;
    do {
      b = view.getUint8(pos++);
      value = (value << 7) | (b & 0x7f);
    } while (b & 0x80);
    return { value: value, pos: pos };
  }

  function parseMidi(arrayBuffer) {
    var view = new DataView(arrayBuffer);
    function ascii(pos, len) {
      var s = '';
      for (var i = 0; i < len; i++) s += String.fromCharCode(view.getUint8(pos + i));
      return s;
    }
    if (arrayBuffer.byteLength < 14 || ascii(0, 4) !== 'MThd') {
      throw new Error('Not a Standard MIDI File (missing MThd header)');
    }
    var headerLen = view.getUint32(4);
    var format = view.getUint16(8);
    var nTracks = view.getUint16(10);
    var division = view.getUint16(12);
    if (division & 0x8000) throw new Error('SMPTE time division not supported');
    var ticksPerQuarter = division;
    if (format !== 0 && format !== 1) throw new Error('Unsupported MIDI format ' + format);

    var pos = 8 + headerLen;
    var rawNotes = [];      // {channel, pitch, tick, velocity, on:boolean}
    var tempoEvents = [];   // {tick, usecPerQuarter}
    for (var t = 0; t < nTracks; t++) {
      if (pos + 8 > arrayBuffer.byteLength || ascii(pos, 4) !== 'MTrk') break;
      var trackLen = view.getUint32(pos + 4);
      var trackEnd = pos + 8 + trackLen;
      pos += 8;
      var tick = 0, runningStatus = 0;
      while (pos < trackEnd) {
        var d = readVarLen(view, pos); pos = d.pos; tick += d.value;
        var status = view.getUint8(pos);
        if (status < 0x80) { status = runningStatus; } // running status
        else { pos++; runningStatus = status; }
        var type = status & 0xf0, channel = status & 0x0f;
        if (type === 0x80 || type === 0x90) {
          var pitch = view.getUint8(pos), vel = view.getUint8(pos + 1); pos += 2;
          rawNotes.push({ channel: channel, pitch: pitch, tick: tick,
            velocity: vel, on: type === 0x90 && vel > 0 });
        } else if (type === 0xa0 || type === 0xb0 || type === 0xe0) {
          pos += 2;
        } else if (type === 0xc0 || type === 0xd0) {
          pos += 1;
        } else if (status === 0xf0 || status === 0xf7) {
          var ld = readVarLen(view, pos); pos = ld.pos + ld.value;
        } else if (status === 0xff) {
          var metaType = view.getUint8(pos); pos++;
          var md = readVarLen(view, pos); pos = md.pos;
          if (metaType === 0x51 && md.value === 3) {
            var usec = (view.getUint8(pos) << 16) | (view.getUint8(pos + 1) << 8) | view.getUint8(pos + 2);
            tempoEvents.push({ tick: tick, usecPerQuarter: usec });
          }
          pos += md.value;
        } else {
          throw new Error('Unknown MIDI event status 0x' + status.toString(16) + ' at offset ' + pos);
        }
      }
      pos = trackEnd;
    }

    // Build tempo map (default 120 bpm = 500000 usec/quarter).
    tempoEvents.sort(function (a, b) { return a.tick - b.tick; });
    var segments = [{ tick: 0, usecPerQuarter: 500000 }].concat(tempoEvents);
    function tickToSeconds(tickTarget) {
      var seconds = 0;
      for (var i = 0; i < segments.length; i++) {
        var segStart = segments[i].tick;
        var segEnd = (i + 1 < segments.length) ? segments[i + 1].tick : tickTarget;
        if (tickTarget <= segStart) break;
        var span = Math.min(tickTarget, segEnd) - segStart;
        seconds += span * segments[i].usecPerQuarter / 1000000 / ticksPerQuarter;
      }
      return seconds;
    }

    // Pair note-on / note-off. Skip channel 9 (drums, MIDI channel 10).
    var open = {};
    var notes = [];
    rawNotes.sort(function (a, b) { return a.tick - b.tick; });
    rawNotes.forEach(function (ev) {
      if (ev.channel === 9) return;
      var key = ev.channel + ':' + ev.pitch;
      if (ev.on) {
        (open[key] = open[key] || []).push(ev);
      } else if (open[key] && open[key].length) {
        var on = open[key].shift();
        var when = tickToSeconds(on.tick);
        var dur = Math.max(0.05, Math.min(4, tickToSeconds(ev.tick) - when));
        notes.push({ pitch: on.pitch, when: when, duration: dur,
          velocity: on.velocity / 127 });
      }
    });
    // Any notes left open (missing note-off): give them a default length.
    Object.keys(open).forEach(function (key) {
      open[key].forEach(function (on) {
        notes.push({ pitch: on.pitch, when: tickToSeconds(on.tick),
          duration: 1.5, velocity: on.velocity / 127 });
      });
    });
    notes.sort(function (a, b) { return a.when - b.when; });
    var duration = 0;
    notes.forEach(function (n) { duration = Math.max(duration, n.when + n.duration); });
    return { notes: notes, duration: duration, format: format, tracks: nTracks,
      ticksPerQuarter: ticksPerQuarter };
  }

  /* ---------------- Piano sampler (FluidR3 samples) ---------------- */
  function base64ToArrayBuffer(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function PianoSampler(audioContext, preset, masterGain) {
    this.ctx = audioContext;
    this.preset = preset;
    this.master = masterGain;
    this.zoneBuffers = {};   // zone index -> Promise<AudioBuffer>
    this.voices = [];        // {source, gain}
    this.decodedCount = 0;   // zones settled (decoded OK or failed)
    this.decodedFail = 0;    // zones whose decode failed
  }
  PianoSampler.prototype.findZone = function (pitch) {
    var zones = this.preset.zones, best = null, bestDist = Infinity;
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      if (pitch >= z.keyRangeLow && pitch <= z.keyRangeHigh) {
        var dist = Math.abs(pitch - z.originalPitch / 100);
        if (dist < bestDist) { bestDist = dist; best = { zone: z, index: i }; }
      }
    }
    if (!best) { // fall back to nearest zone by range
      for (var j = 0; j < zones.length; j++) {
        var zj = zones[j];
        var d = pitch < zj.keyRangeLow ? zj.keyRangeLow - pitch : pitch - zj.keyRangeHigh;
        if (d < bestDist) { bestDist = d; best = { zone: zj, index: j }; }
      }
    }
    return best;
  };
  PianoSampler.prototype.getZoneBuffer = function (zoneIdx) {
    var self = this;
    if (!self.zoneBuffers[zoneIdx]) {
      var zone = self.preset.zones[zoneIdx];
      var ab = base64ToArrayBuffer(zone.file);
      self.zoneBuffers[zoneIdx] = self.ctx.decodeAudioData(ab.slice(0));
      // Count settlements so the app can show real load progress (x/20)
      // and tell a decode failure apart from a slow decode.
      self.zoneBuffers[zoneIdx].then(function () { self.decodedCount++; },
        function () { self.decodedCount++; self.decodedFail++; });
    }
    return self.zoneBuffers[zoneIdx];
  };
  // Decode every piano zone up front, so no note has to wait for its sound
  // to be decoded after it was already supposed to play. On a phone the
  // first decode of a zone can take a second or more, and a note whose
  // release had already passed by the time its sound was ready came out
  // silent (the player looked fine — progress moved — but nothing was
  // heard). One bad zone must not block the rest.
  PianoSampler.prototype.preloadAll = function () {
    var self = this;
    var jobs = [];
    for (var i = 0; i < self.preset.zones.length; i++) {
      jobs.push(self.getZoneBuffer(i).catch(function () { /* skip bad zone */ }));
    }
    return Promise.all(jobs);
  };
  PianoSampler.prototype.playNote = function (when, pitch, duration, velocity) {
    var self = this;
    var found = self.findZone(pitch);
    if (!found) return;
    var zone = found.zone;
    self.getZoneBuffer(found.index).then(function (buffer) {
      if (!self.voices) return; // sampler stopped/disposed
      // Safety net for a slow first decode: if this note's scheduled time
      // has already passed by the time its sound is ready, start it just
      // ahead of now instead of in the past. Without this the note's
      // release envelope had already decayed to silence before the sound
      // even started. Future notes are untouched (startAt stays `when`).
      var now = self.ctx.currentTime;
      var startAt = Math.max(when, now + 0.02);
      var endAt = Math.max(when + duration, startAt + 0.05);
      var source = self.ctx.createBufferSource();
      source.buffer = buffer;
      var rate = Math.pow(2, (pitch - zone.originalPitch / 100 +
        (zone.coarseTune || 0) + (zone.fineTune || 0) / 100) / 12);
      source.playbackRate.value = rate;
      var loopStart = zone.loopStart / zone.sampleRate;
      var loopEnd = zone.loopEnd / zone.sampleRate;
      if (loopEnd > loopStart && loopEnd <= buffer.duration) {
        source.loop = true;
        source.loopStart = loopStart;
        source.loopEnd = loopEnd;
      }
      var gain = self.ctx.createGain();
      var peak = Math.min(1, velocity) * 0.85;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), startAt + 0.01);
      // Gentle release after the written note length.
      gain.gain.setTargetAtTime(0.0001, endAt, 0.12);
      source.connect(gain);
      gain.connect(self.master);
      var stopAt = endAt + 1.0;
      try { source.start(startAt, 0); } catch (e) { return; }
      try { source.stop(stopAt); } catch (e) { /* already stopped */ }
      var voice = { source: source, gain: gain, stopAt: stopAt };
      self.voices.push(voice);
      source.onended = function () {
        var ix = self.voices.indexOf(voice);
        if (ix >= 0) self.voices.splice(ix, 1);
        try { gain.disconnect(); } catch (e) { /* already gone */ }
      };
    }).catch(function () { /* corrupt zone sample: skip the note */ });
  };
  PianoSampler.prototype.stopAll = function () {
    var voices = this.voices.slice();
    this.voices = [];
    voices.forEach(function (v) {
      try { v.source.stop(); } catch (e) { /* already stopped */ }
      try { v.gain.disconnect(); } catch (e) { /* already gone */ }
    });
  };

  /* ---------------- Player: load / play / pause / seek / stop ---------------- */
  function MidiPlayer(options) {
    options = options || {};
    this.onprogress = options.onprogress || function () {};
    this.onended = options.onended || function () {};
    this.onstate = options.onstate || function () {};
    this.ctx = null;
    this.sampler = null;
    this.master = null;
    this.song = null;
    this.volume = (typeof options.volume === 'number') ? options.volume : 0.8;
    this.position = 0;
    this.playing = false;
    this._playStartCtxTime = 0;
    this._playStartPosition = 0;
    this._timer = null;
    this._nextNoteIndex = 0;
    this._lookahead = 2.0;
    this._preset = options.preset || null;
  }
  MidiPlayer.prototype._ensureContext = function () {
    if (this.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio is not supported on this device');
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    // Soft-clip limiter: dense hymns (many simultaneous notes) can push the
    // summed signal well past 1.0. A WaveShaper with a gentle tanh curve
    // rounds peaks off instead of ducking the whole mix the way a compressor
    // does, so quiet passages stay audible and loud ones never hard-clip.
    // (v1.3 used a DynamicsCompressor here; on this phone it squashed the
    // busy middle of hymns down to silence, and the AnalyserNode tap added
    // in v1.3 silenced even the test beep, so both are gone.)
    var shaper = this.ctx.createWaveShaper();
    var curve = new Float32Array(1024);
    for (var i = 0; i < 1024; i++) {
      var x = i / 512 - 1;
      curve[i] = Math.tanh(1.5 * x) / Math.tanh(1.5);
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    this.master.connect(shaper);
    shaper.connect(this.ctx.destination);
    if (!this._preset) {
      if (typeof _tone_0000_FluidR3_GM_sf2_file === 'undefined') {
        throw new Error('Piano sound data is missing');
      }
      this._preset = _tone_0000_FluidR3_GM_sf2_file;
    }
    this.sampler = new PianoSampler(this.ctx, this._preset, this.master);
  };
  // How many piano notes are sounding right now (diagnostics).
  MidiPlayer.prototype.getActiveVoices = function () {
    return this.sampler ? this.sampler.voices.length : 0;
  };
  MidiPlayer.prototype.load = function (arrayBuffer) {
    this.stop();
    this.song = parseMidi(arrayBuffer);
    this.position = 0;
    return this.song;
  };
  // Decode all piano sounds now (in the background) so pressing play later
  // is instant. Safe to call before any user gesture: decoding works while
  // the audio context is still suspended; play() resumes it.
  MidiPlayer.prototype.preload = function () {
    this._ensureContext();
    if (!this.sampler) return Promise.resolve();
    return this.sampler.preloadAll();
  };
  MidiPlayer.prototype.getDecodedZones = function () {
    return this.sampler ? this.sampler.decodedCount : 0;
  };
  MidiPlayer.prototype.getFailedZones = function () {
    return this.sampler ? this.sampler.decodedFail : 0;
  };
  MidiPlayer.prototype.getTotalZones = function () {
    return this.sampler ? this.sampler.preset.zones.length : 0;
  };
  MidiPlayer.prototype.getAudioState = function () {
    return this.ctx ? this.ctx.state : 'no audio yet';
  };
  // Play a plain beep (no piano samples involved) through the same output
  // chain. If this is heard but the hymns stay silent, the phone's sound
  // works and the problem is the piano sounds; if this is silent too, the
  // phone's sound output (mute/volume) is the problem.
  MidiPlayer.prototype.testSound = function () {
    this._ensureContext();
    var self = this;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    var t = this.ctx.currentTime + 0.05;
    [440, 554.37].forEach(function (freq, i) {
      var osc = self.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      var g = self.ctx.createGain();
      var start = t + i * 0.4;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.5, start + 0.02);
      g.gain.setTargetAtTime(0.0001, start + 0.3, 0.05);
      osc.connect(g);
      g.connect(self.master);
      osc.start(start);
      osc.stop(start + 0.7);
    });
    return true;
  };
  MidiPlayer.prototype.getDuration = function () {
    return this.song ? this.song.duration : 0;
  };
  MidiPlayer.prototype.getPosition = function () {
    if (this.playing && this.ctx) {
      return Math.min(this.getDuration(),
        this._playStartPosition + Math.max(0, this.ctx.currentTime - this._playStartCtxTime));
    }
    return this.position;
  };
  // Point the scheduler at the first note that has not ended yet at the
  // current position (notes are sorted by start time).
  MidiPlayer.prototype._resetNextNoteIndex = function () {
    this._nextNoteIndex = 0;
    if (!this.song) return;
    var notes = this.song.notes;
    while (this._nextNoteIndex < notes.length &&
      notes[this._nextNoteIndex].when + notes[this._nextNoteIndex].duration < this.position) {
      this._nextNoteIndex++;
    }
  };
  // Lookahead scheduler: schedule only the notes starting in the next few
  // seconds, a little at a time as playback advances. The old code scheduled
  // all ~3000 notes the instant play was pressed, which overwhelmed the
  // phone (and, on some devices, only the last few notes ever sounded).
  MidiPlayer.prototype._scheduleAhead = function () {
    var self = this;
    if (!self.song || !self.sampler || !self.playing) return;
    var pos = self.getPosition();
    var horizon = pos + self._lookahead;
    var notes = self.song.notes;
    while (self._nextNoteIndex < notes.length) {
      var n = notes[self._nextNoteIndex];
      if (n.when >= horizon) break;
      if (n.when + n.duration >= pos) {
        var when = self._playStartCtxTime + (n.when - self._playStartPosition);
        var dur = n.when + n.duration - Math.max(n.when, pos);
        self.sampler.playNote(when, n.pitch, Math.min(4, Math.max(0.05, dur)), n.velocity);
      }
      self._nextNoteIndex++;
    }
  };
  MidiPlayer.prototype._startTimer = function () {
    var self = this;
    self._stopTimer();
    self._timer = setInterval(function () {
      var pos = self.getPosition();
      self._scheduleAhead();
      self.onprogress(pos, self.getDuration());
      if (pos >= self.getDuration() && self.getDuration() > 0) {
        self._finish();
      }
    }, 150);
  };
  MidiPlayer.prototype._stopTimer = function () {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  };
  MidiPlayer.prototype._finish = function () {
    this._stopTimer();
    this.playing = false;
    this.position = 0;
    if (this.sampler) this.sampler.stopAll();
    this.onprogress(0, this.getDuration());
    this.onstate(false);
    this.onended();
  };
  MidiPlayer.prototype.play = function () {
    if (!this.song) return false;
    this._ensureContext();
    var self = this;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.position >= this.getDuration()) this.position = 0;
    this._playStartPosition = this.position;
    this._playStartCtxTime = this.ctx.currentTime + 0.06;
    this._resetNextNoteIndex();
    this._scheduleAhead();
    this.playing = true;
    this._startTimer();
    this.onstate(true);
    return true;
  };
  MidiPlayer.prototype.pause = function () {
    if (!this.playing) return;
    this.position = this.getPosition();
    this.playing = false;
    this._stopTimer();
    if (this.sampler) this.sampler.stopAll();
    this.onprogress(this.position, this.getDuration());
    this.onstate(false);
  };
  MidiPlayer.prototype.stop = function () {
    this.playing = false;
    this.position = 0;
    this._stopTimer();
    if (this.sampler) this.sampler.stopAll();
    if (this.song) this.onprogress(0, this.getDuration());
    this.onstate(false);
  };
  MidiPlayer.prototype.seek = function (seconds) {
    if (!this.song) return;
    var wasPlaying = this.playing;
    if (this.sampler) this.sampler.stopAll();
    this._stopTimer();
    this.position = Math.max(0, Math.min(this.getDuration(), seconds));
    this._resetNextNoteIndex();
    if (wasPlaying) {
      this._playStartPosition = this.position;
      this._playStartCtxTime = this.ctx.currentTime + 0.06;
      this._scheduleAhead();
      this._startTimer();
    }
    this.onprogress(this.position, this.getDuration());
  };
  MidiPlayer.prototype.setVolume = function (v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  };

  global.parseMidi = parseMidi;
  global.PianoSampler = PianoSampler;
  global.MidiPlayer = MidiPlayer;
})(typeof window !== 'undefined' ? window : this);

// v1.2 rebuild note: retry after a transient Gradle failure in run #9 (no code change).
// v1.4 rebuild note: retry after a transient Gradle failure in run #17 (no code change).
