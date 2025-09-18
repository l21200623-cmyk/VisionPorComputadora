// detectors.js - lógica de detección/estado con histéresis

export class GestureCounters {
  constructor(cfg) {
    this.cfg = cfg;
    this.reset();
  }
  reset() {
    this.blinkCount = 0;
    this.browCount  = 0;
    this.mouthCount = 0;

    this.states = {
      blink: false,
      brow:  false,
      mouth: false
    };
    this.streaks = { blink: 0, brow: 0, mouth: 0 };
  }

  /** Obtiene valor de un blendshape por nombre; si no existe, 0 */
  static getBS(blendshapes, name) {
    if (!blendshapes || !blendshapes.categories) return 0;
    const found = blendshapes.categories.find(c => c.categoryName === name);
    return found ? found.score : 0;
  }

  /**
   * Actualiza contadores a partir de blendshapes.
   * Se aplica histéresis con on/off y minFrames.
   */
  updateFromBlendshapes(blendshapes) {
    // Blink: promedio de ambos ojos
    const eyeL = GestureCounters.getBS(blendshapes, 'eyeBlinkLeft');
    const eyeR = GestureCounters.getBS(blendshapes, 'eyeBlinkRight');
    const blinkVal = (eyeL + eyeR) / 2;

    // Brow raise: inner up
    const browVal = GestureCounters.getBS(blendshapes, 'browInnerUp');

    // Mouth open: jawOpen
    const mouthVal = GestureCounters.getBS(blendshapes, 'jawOpen');

    this._applyHysteresis('blink', blinkVal, this.cfg.blink);
    this._applyHysteresis('brow',  browVal,  this.cfg.brow);
    this._applyHysteresis('mouth', mouthVal, this.cfg.mouth);

    return {
      blinkVal, browVal, mouthVal,
      blinkCount: this.blinkCount,
      browCount:  this.browCount,
      mouthCount: this.mouthCount
    };
  }

  _applyHysteresis(kind, val, thr) {
    const active = this.states[kind];

    if (!active) {
      if (val >= thr.on) {
        this.streaks[kind] += 1;
        if (this.streaks[kind] >= (thr.minFrames ?? 1)) {
          // Evento cuenta cuando pasa de inactivo -> activo
          this.states[kind] = true;
          this.streaks[kind] = 0;
          if (kind === 'blink') this.blinkCount++;
          if (kind === 'brow')  this.browCount++;
          if (kind === 'mouth') this.mouthCount++;
        }
      } else {
        this.streaks[kind] = 0;
      }
    } else {
      // activo → esperar que caiga por debajo de off N frames
      if (val <= thr.off) {
        this.streaks[kind] += 1;
        if (this.streaks[kind] >= (thr.minFrames ?? 1)) {
          this.states[kind] = false;
          this.streaks[kind] = 0;
        }
      } else {
        this.streaks[kind] = 0;
      }
    }
  }
}
