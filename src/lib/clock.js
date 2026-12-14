export function createClock(initialTime = new Date()) {
  let currentTime = new Date(initialTime);

  if (Number.isNaN(currentTime.getTime())) {
    throw new TypeError('Invalid initial clock time');
  }

  return {
    now() {
      return new Date(currentTime);
    },

    set(time) {
      const nextTime = new Date(time);

      if (Number.isNaN(nextTime.getTime())) {
        throw new TypeError('Invalid clock time');
      }

      currentTime = nextTime;
      return this.now();
    },

    advance(milliseconds) {
      if (!Number.isFinite(milliseconds)) {
        throw new TypeError('Milliseconds must be a number');
      }

      currentTime = new Date(currentTime.getTime() + milliseconds);
      return this.now();
    },
  };
}