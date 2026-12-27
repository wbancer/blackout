/** What flies about after something has happened. */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  age: number;
  life: number;
  gravity: number;
  /** It glows, and has a halo. */
  hot: boolean;
  /** A streak points the way it flies, a crumb is an angular piece that turns over, a drop or a flake of dust is round. */
  shape: 'streak' | 'crumb' | 'drop';
}

/** Room for so many particles, which all effects share. Where there is no room the oldest one has to go. */
export function createPool(capacity: number) {
  const all: Particle[] = [];
  let next = 0;
  return {
    add(particle: Omit<Particle, 'age'>) {
      all[next] = { ...particle, age: 0 };
      next = (next + 1) % capacity;
    },
    /** Moves them, and calls `show` for each that is still there. */
    update(seconds: number, show: (particle: Readonly<Particle>) => void) {
      for (const p of all) {
        if (p.age >= p.life) continue;
        p.age += seconds;
        p.vy += p.gravity * seconds;
        p.x += p.vx * seconds;
        p.y += p.vy * seconds;
        if (p.age < p.life) show(p);
      }
    },
  };
}
