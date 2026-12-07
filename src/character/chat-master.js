// The assistant is independent of the collectible home characters. Both
// twins share one voice/name; neither is selectable as a home trait.
export const CHAT_MASTER = Object.freeze({
  name: '问问',
  title: '问问大师',
  twins: Object.freeze([
    Object.freeze({
      id: 'indigo',
      avatar: './art/master-twin-indigo-avatar.webp',
    }),
    Object.freeze({
      id: 'rose',
      avatar: './art/master-twin-rose-avatar.webp',
    }),
  ]),
});

// All URLs are static local constants. These avatars are decorative: the
// message itself already communicates who is speaking.
export function masterAvatarMarkup() {
  return CHAT_MASTER.twins.map(twin =>
    `<img src="${twin.avatar}" alt="" width="256" height="256" decoding="async">`
  ).join('');
}
