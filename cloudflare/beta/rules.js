// The complete list of what the statistics can contain. Anything else in a request is thrown away.
const one = list => v => list.includes(v), re = r => v => r.test(v);
export const MODES = ['menus', 'story', 'tutorial', 'tournament', 'battle', 'training', 'online', 'basketball', 'tennis', 'soccer', 'kickball', 'dance-battle', 'dance-studio'];
export const RULES = {
  visit: one(['1']),                                                   // a visit began (country, region, device, browser and version are counted with it)
  ref: one(['playtestswap', 'search', 'github', 'reddit', 'discord', 'youtube', 'x', 'facebook', 'instagram', 'tiktok', 'itch', 'other', 'direct']),
  device: one(['computer', 'phone', 'tablet']), browser: one(['chrome', 'safari', 'firefox', 'edge', 'samsung', 'opera', 'other']),
  load: one(['ok', 'failed']), loadtime: one(['under 5 s', '5-10 s', '10-20 s', '20-40 s', 'over 40 s']),
  mode: one(MODES), seconds: one(MODES), fighter: re(/^[a-z][a-z0-9_]{1,23}$/),
  match: re(/^(story|tutorial|tournament|battle|training|online|basketball|tennis|soccer|kickball|dance-battle):(finished|left)$/), tutorial: one(['started', 'finished']),
  chapter: re(/^MISSION \d\d$/), fps: one(['computer:under 25', 'computer:25-40', 'computer:40-55', 'computer:55+', 'phone:under 25', 'phone:25-40', 'phone:40-55', 'phone:55+', 'tablet:under 25', 'tablet:25-40', 'tablet:40-55', 'tablet:55+'])
};
export const CAP = { seconds: 600, default: 20 };                      // the most one request can add to one total
export const VERSION = /^v\d{1,2}\.\d{1,3}\.\d{1,3}$/;
export const CATEGORIES = ['Bug', 'Gameplay/Controls', 'Visuals', 'Performance', 'Story', 'Suggestions', 'Other'];
export const PLACE = /^(menus|story|tutorial|tournament|battle|training|online|basketball|tennis|soccer|kickball|dance-battle|dance-studio)( · MISSION \d\d)?$/;
export const KEEP_DAYS = { stats: 365, feedback: 365 };                // proposed; the Privacy page says the same
export const today = () => new Date().toISOString().slice(0, 10);
