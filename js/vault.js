// Det hemmelige hjørne: i ét bestemt rum spørger spillet om et kodeord i højre side af startområdet.
// Repoet er offentligt, så her ligger kun kodeordets aftryk (SHA-256), aldrig selve ordet.
export const VAULT_ROOM = '6767Q', REWARD = 1000000;
const PRINT = '60182edb0f0fb525eb367c8ed992e48fa3d66809e7d1d76058b060d6e3139df6';
// Man kigger mod +z, så højre er negativ x. Begge højre hjørner tæller, men ikke startpladsen imellem dem.
export const inCorner = (p) => p.x < -6.5 && p.z < 0 && (p.z < -7 || p.z > -2.6);
export async function opens(word) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${VAULT_ROOM}:${word.trim().toLowerCase()}`));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('') === PRINT;
}
