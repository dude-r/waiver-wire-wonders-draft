import type { DimensionId } from './types';

/** Visitor thoughts by trigger. `{place}` and `{dim}` are filled in at runtime. */
export const THOUGHTS = {
  arrive: ['So this is the Junction.', 'The air tastes like rain and copper.', 'I could hear the city before I saw it.', 'Where does everyone go first?', 'My cousin said to follow the lights.'],
  arriveBack: ['Good to be back.', 'It has grown since last time.', 'I kept thinking about this place.'],
  night: ['This place looks completely different at night.', 'Nobody seems to sleep here.', 'The signs come alive after dark.'],
  heading: ['Off to {place}.', '{place} sounds right for tonight.', "Let's see what {place} is about."],
  tip: ['I heard good things about {place}.', 'Someone from {dim} told me to try {place}.', 'Everyone keeps mentioning {place}.'],
  favorite: ['Back to {place}. Some habits are worth keeping.', '{place} never lets me down.'],
  loved: ['{place} was worth the crossing.', "I've never had anything quite like {place}.", "I'm telling everyone about {place}."],
  fine: ['{place} was all right.', 'Decent. I would go again if it were closer.'],
  poor: ['{place} was not worth the price.', 'I expected more from {place}.'],
  crowded: ["Too crowded. I'll try somewhere else.", 'The line at {place} goes on forever.', 'I cannot move for people here.'],
  closed: ['{place} is closed. Of course it is.'],
  queue: ['The line is moving. Slowly.', 'It must be good if people wait like this.'],
  rain: ['I should get out of this rain.', 'Rain makes the whole street glow.', 'I should have brought an umbrella.'],
  sit: ['I could watch people here for hours.', 'Just five minutes off my feet.', 'You can feel the trains through the bench.'],
  gaze: ['Who thinks to build something like this?', 'I want to remember this.', 'It hums if you stand close enough.'],
  music: ['I was only passing through. Then the music started.', 'I hope they play one more.'],
  chat: ['Met someone from {dim}. They count time differently.', 'A stranger from {dim} just showed me the stars on their map.', 'People from {dim} laugh at the same jokes.'],
  chatSame: ['Ran into someone from home.', 'Good company makes the walk shorter.'],
  explore: ["I haven't been down this way yet.", 'There has to be something around this corner.', 'I like the quiet streets best.'],
  hungry: ['I need to eat something soon.', 'Something smells incredible.'],
  tired: ['My feet are done for the day.', 'Time to find the gateway home.'],
  broke: ['I have spent more than I meant to.'],
  unhappy: ['There is not much for me here.', 'I will not hurry back.'],
  nothing: ['Is there nothing open around here?', 'It is mostly empty ground.'],
  bridge: ['You can see the whole district from up here.'],
} as const;

export type Trigger = keyof typeof THOUGHTS;
export const dimName: Record<DimensionId, string> = { origin: 'the Origin', neo: 'Neo Tokyo', retro: 'Retro America', antiquity: 'Antiquity', abyssal: 'the Abyss', orbital: 'the Frontier', unknown: 'somewhere else' };
