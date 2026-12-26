# Production log

One line per episode. Minutes are GitHub Actions minutes, read from the run times (the billing page needs the owner's login).
Writers without access to the Library of Congress use the `scout` workflow: it runs `find`, `look` and `preview` on GitHub and leaves the results on the branch `scout-results`.

Actions minutes used so far (rounded up, 2026-12-23 22:55 UTC): about 890, of which scout runs about 300. Note: render.yml now deletes each episode's frames before the next one (a two-episode run filled the runner disk on Dec 23). Quotes need 4+ words or the voice check fails. Narration now needs about 1,930+ words to clear 10 minutes safely (Brooklyn Bridge at 1,823 words came out 9:51, Liberty Bonds at 1,826 came out 9:55). Free limit 2,000 a month; stop new renders near 1,850.

## New topic families (Dec 24, Ryan)
Mixed in with the history episodes: stories from 2000 to now that people talked about, told as a mystery (what happened, why, what came next); episodes built around one person; events; science explained. Pictures for these can also come from Wikimedia Commons, but only public domain (U.S. government works: NASA, NOAA, USGS, NIH, DOJ and others), CC0 or plain CC BY. Commons licenses are read from the Commons API when searching and again at build time, and each Commons picture is credited (title, author, license, link) in the description. Share-alike, non-commercial and no-derivatives files are refused. Living people: documented facts with sources only, no speculation, no fake likeness.

## YouTube policy safeguards (Dec 24)
Ryan worries about anti-AI callout channels and YouTube's July 2026 rule on mass-produced, templated videos. From now on:
- upload.txt ends with a Sources list (the pages each fact was checked against, from the episode's `links`), the Library of Congress photo links, the Natural Earth map credit, and the line "Narration: synthetic voice."
- No AI-generated "historical" pictures, ever. Photos come only from the Library of Congress (the checker refuses anything else) and maps from Natural Earth.
- `python episode.py check` refuses a clean episode that repeats the previous episode's hook, repeats the first six scenes of any of the last three, or has the same number of scenes and chapters as the one before.
- Narration speed varies by episode, up to 3% slower, never faster, so episodes don't sound timed alike.
- Music is still the Scott Joplin set, shuffled per episode and changed at every chapter and mood. Recordings with unclear terms (for example the Marine Band site) were not added.
- For episodes already rendered, uploads/<episode>-extra.txt has the lines to paste at the end of the description.
- Facts are still checked against primary or institutional pages, and anything unchecked is cut.

## Animated maps (atlas scenes)
Ryan asked for more animation and real maps for war topics (Dec 24). New clean scene type `atlas` (src/atlas.jsx): the map is a relief model lying on a table (CSS 3D tilt of 30 degrees, land slabs with depth), the camera eases between views, territory fills spread out from a point and rise, arrows draw themselves, toy soldiers, ships and cannons stand up on the map and march along routes, battles flash with a shockwave, dates change in the corner. Geography is Natural Earth (public domain): countries and US states through world-atlas and us-atlas, rivers and lakes in src/geo. Borders are today's, and the source line says so. The same scene serves economic topics (trade routes, cotton to Egypt and India). Labels that would sit on top of a newer label fade out.

## Clean style and hooks (from 2026-12-24, Ryan's ask)

Episodes with `"style": "clean"` use src/clean.jsx: a dark studio, photos as lit planes in 3D space, a camera that glides at 24 frames a second, extruded numbers, 3D columns, Inter and DM Serif type. Real Blender was ruled out: no GPU on free runners, and CPU renders of 15,000 frames per episode would take hours. The look is built with CSS 3D inside Remotion instead.

Every clean episode opens with a hook of under 95 words before its `title` scene, and names it in `"hook"`. The hooks rotate in this order, one per episode:

1. number: a shocking figure in the first sentence
2. scene: drop the viewer into one moment, then say why it matters
3. question: an open question the episode promises to answer
4. myth: what most people believe, then that it's wrong
5. stakes: why it matters to the viewer's money or life today
6. flashforward: the most dramatic moment first, then back to the start

Advice behind it (YouTube Creator Playbook, first 15 seconds): grab attention at once, make the topic clear early, tease what's coming, no long branded intro. Industry guides add: aim for an intro of about 8 to 10 seconds, and most viewers who leave do so in the first 30.

| Episode file | Title | Look | Render run | Minutes | Release |
|---|---|---|---|---|---|
| episodes/sears.json | Amazon Didn't Kill Sears. Look at the Dates. | collage v2 | 51393170469 failed (ffmpeg 8), 51396894662 built but release refused (403), 51405252723 done | 15 + 35 + 41 | artifact, 2 days |
| episodes/2026-12-23.json | Henry Ford Didn't Double Pay So Workers Could Buy Cars | collage v2, its own colours | 51403574049 cancelled, 51405257314 done | 6 + 28 | artifact, 2 days |
| episodes/2026-12-23-2.json | The Week One Banker Was America's Central Bank | collage v2, its own colours | 51413671500 done, 10.49 min video | 36 | artifact, 2 days |
| episodes/2026-12-23-3.json | 9,000 Banks Failed. Then a Promise Stopped It. | collage v2, its own colours | 51415137220 done, 10.21 min video | 31 | artifact, 2 days |
| episodes/2026-12-23-4.json | A $7 Million Ditch Made New York the Money Capital | collage v2, first route map (front) and line chart | 51418655539 done, 10.45 min video | 20 | artifact, 2 days |
| episodes/2026-12-23-5.json | Breaking Up Standard Oil Made Rockefeller Three Times Richer | collage v2, more cartoons | 51422470476 done, 10.22 min video | 36 | artifact, 2 days |
| episodes/2026-12-23-6.json | Napoleon Needed Cash. America Doubled in Size. | collage v2, two route maps | 51425550734 done, 10.65 min video | 30 | artifact, 2 days |
| episodes/2026-12-23-7.json | Congress Paid for the Railroad by the Mile. Guess What Happened. | collage v2 | 51428045928 done, 10.13 min video | 32 | artifact, 2 days |
| episodes/2026-12-23-8.json | America Gave Away 270 Million Acres. Here's Who Really Got It. | collage v2 | 51430606926 done but 9.89 min (too short); narration extended, re-render 51437807789 done, 10.09 min video | 27 + 30 | artifact, 2 days |
| episodes/2026-12-23-9.json | Hoover Dam Paid for Itself. Here's Who Paid the Rest. | collage v2, power-route map | 51432874990 done, 10.53 min video | 19 | artifact, 2 days |
| episodes/2026-12-23-10.json | America Spent $375 Million on a Shortcut. Then Handed It Over. | collage v2, Panama map | 51434896682 done, 10.13 min video | 33 | artifact, 2 days |
| episodes/2026-12-23-11.json | America Banned Gold for 40 Years. Here's What Happened. | collage v2 | 51439138484 done, 10.19 min video | 18 | artifact, 2 days |
| episodes/2026-12-23-12.json | A 62-Day Army Road Trip Built America's Interstates | collage v2, convoy route map | 51441807963 done, 10.52 min video | 26 | artifact, 2 days |
| episodes/2026-12-23-13.json | The Pony Express Lasted 18 Months. A Wire Killed It. | collage v2, route-state map | 51445311466 done, 10.39 min video | 18 | artifact, 2 days |
| episodes/2026-12-23-14.json | Carnegie Sold Out for $480 Million. Then Gave His Fortune Away. | collage v2, Scotland–Pittsburgh map, more quotes | 51447368464 done, 10.45 min video | 27 | artifact, 2 days |
| episodes/2026-12-23-15.json | 120,000 People Paid for the Statue of Liberty's Base. Most Gave $1. | collage v2, Atlantic route map | 51449334153 done, 10.30 min video | 19 | artifact, 2 days |
| episodes/2026-12-23-16.json | The Brooklyn Bridge Cost $18 Million. Walking Across Cost a Penny. | collage v2, toll math | 51451584554 came out 9.85 min (too short), re-render 51456383950 done, 10.35 min video | 26 + 32 | artifact, 2 days |
| episodes/2026-12-23-17.json | America Borrowed $17 Billion From Its Own People to Fight WWI | collage v2, poster-heavy | 51453602470 came out 9.92 min (too short), re-render 51457354433 failed (runner disk filled, two episodes in one run), 51468957646 done, 10.51 min video | 20 + 68 lost + 30 | artifact, 2 days |
| episodes/2026-12-23-18.json | America's First Income Tax Was 1%. Fewer Than 1 in 100 Paid It. | collage v2, period cartoons | first render cancelled to lengthen, 51457354433 failed (runner disk filled), 51468966463 done, 10.43 min video | 1 + 32 | artifact, 2 days |
| episodes/2026-12-23-19.json | Pullman Built a Perfect Town. Then He Wouldn't Cut the Rent. | collage v2, strike newspaper pages | 51457784871 done, 10.45 min video | 17 | artifact, 2 days |
| episodes/2026-12-23-20.json | Jay Cooke Sold a Billion in War Bonds. Then His Bank Broke Wall Street. | collage v2, 1873 newspaper engravings | 51460114546 done, 10.87 min video | 34 | artifact, 2 days |
| episodes/2026-12-23-21.json | Only 1 in 10 Families Owned Stock in 1929. The Crash Hit Everyone. | collage v2, Dow line charts | 51463992096 done, 10.67 min video (that run also rebuilt gold rush) | 62 for both | artifact, 2 days |
| episodes/2026-12-23-22.json | Gold Rush Miners Went From $20 a Day to $8. Shopkeepers Got Rich. | collage v2, output line chart | 51464313297 done, 11.36 min video | 35 | artifact, 2 days |
| episodes/2026-12-23-23.json | Social Security's First Retiree Paid $24.75. She Collected $22,888. | collage v2, 1930s-70s posters | 51465911069 done, 11.30 min video | 32 | artifact, 2 days |
| episodes/2026-12-23-24.json | America Didn't Want a Central Bank. So It Built Twelve. | collage v2, Reserve Bank map, Senate vote pie | 51467714117 done, 10.75 min video | 34 | artifact, 2 days |
| episodes/2026-12-24-25.json | TVA Made Electricity Cheap. Then It Cost 5 Times More. | collage v2, FSA dam photos, Valley states map | 51469404569 done, 11.12 min video | 35 | artifact, 2 days |
| episodes/2026-12-24-26.json | Woolworth Paid Cash for the World's Tallest Building. Then the Stores Vanished. | collage v2, store-count line chart, abroad map | 51470983005 done, 10.50 min video | 32 | artifact, 2 days |
| episodes/2026-12-24-27.json | Prohibition Swamped the Federal Courts. 2 of Every 3 Cases Were About Liquor. | collage v2, court-share pies, prisoner squares | 51475103622 done, 11.12 min video | 34 | artifact, 2 days |
| episodes/2026-12-24-28.json | The Empire State Building Opened 75% Empty. $1 Tickets Kept It Alive. | collage v2, sky-race bars, visitor squares | 51476756091 done | | artifact, 2 days |
| episodes/2026-12-24-29.json | The Golden Gate Bridge Cost $35 Million. Tolls Paid Back $74 Million. | collage v2, toll bars, ferry fare war | 51488908126 done, 10.52 min video (first try 51479802571 cancelled at the minutes cap) | 11 | artifact, 2 days |
| episodes/2026-12-24-30.json | In 1935, 9 of 10 Farms Had No Electricity. Cheap Loans Fixed It. | collage v2, REA posters, farm power line chart | 51488918890 done, 10.54 min video (first try 51481529018 cancelled at the minutes cap) | 11 | artifact, 2 days |
| episodes/2026-12-24-31.json | Montgomery Ward Saved Cash for a Depression That Never Came | collage v2, catalog page bars, anti mail order cartoons | 51497216310 done, 11.06 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-32.json | Wrigley Borrowed $250,000 in the Panic of 1907. Sales Went to $3 Million. | collage v2, gum trademark files, Catalina photos | 51501911151 done, 10.56 min video (first render 51499496564 came out 9.94 min, so narration lengthened) | 17 | artifact, 2 days |
| episodes/2026-12-24-33.json | Milton Hershey Went Broke Twice. Then He Sold Caramels for $1 Million. | collage v2, caramel and chocolate trademark files, Ration D | 51501934978 done, 11.0 min video | 20 | artifact, 2 days |
| episodes/2026-12-24-34.json | Singer Let Families Pay for Sewing Machines Over Time. Sales Tripled in a Year. | collage v2, Singer trade cards, Singer Tower photos, Kilbowie bars | 51503223358 done, 11.5 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-35.json | Kodak Invented the Digital Camera in 1975. Then Digital Cameras Bankrupted It. | collage v2, 1889 round snapshots, Kodak Park photos, payroll bars | 51504955136 done, 11.2 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-36.json | A Coke Cost a Nickel for 73 Years. Here's Why the Price Never Moved. | collage v2, soda fountain photos, syrup and sugar bars, vending machine numbers | 51506485207 done, 11.0 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-37.json | A&P Was the Biggest Store Chain in the World. Then It Went Bankrupt Twice. | collage v2, A&P store windows 1938 to 1940, trademark files, store count bars | 51508724360 done, 11.0 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-38.json | Penn Central Was America's Sixth Biggest Company. It Went Broke in 871 Days. | collage v2, Pennsylvania and New York Central photos, commercial paper bars, Conrail stats | 51511051149 done, 11.4 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-39.json | Studebaker Closed Its Big Plant in 1963. Thousands of Workers Lost Their Pensions. | collage v2, Studebaker Museum cars and wagons, pension share pies, Javits photos | 51512802754 done, 11.6 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-40.json | Western Union Sent 200 Million Telegrams in 1929. In 2005, It Sent 20,000. | collage v2, Lewis Hine messenger photos, 1875 operating room, telegram bars | 51514410600 done, 11.6 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-41.json | Bethlehem Steel Helped Build America. In 2001, It Went Bankrupt. | collage v2, Bethlehem works panoramas, Sparrows Point 1940, shipyard portraits, pension stats | 51516110291 done, 11.3 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-42.json | AT&T Had Over a Million Workers. In 1984, the Government Broke It Into 8 Pieces. | collage v2, switchboard photos, Bell and Vail portraits, Baby Bells lists, breakup bars | 51537662706 done, 11.8 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-43.json | Pan Am Was the World's Most Famous Airline. It Lasted 64 Years. | collage v2, China Clipper photos, Pan Am posters, Lindbergh 1929, Pan Am Building, Lockerbie stats | 51538315382 done, 11.3 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-44.json | International Harvester Made 85% of America's Reapers. Then It Sold the Farm. | collage v2, McCormick reaper print, 1907 IH works panoramas, Farmall photos, FFA 1942, debt and layoff stats | 51540280522 done, 11.5 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-45.json | Two Men Tried to Corner America's Gold in 1869. It Collapsed in Minutes. | collage v2, 1869 Gold Room engraving, Black Friday board, Nast and Puck cartoons, Lyndhurst, gold price bars | 51542659402 done, 10.9 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-46.json | Andrew Jackson Killed America's Central Bank. Then Came the Panic of 1837. | collage v2, Bank War cartoons 1832-1839, Second Bank building and branch, deposit and loan bars | 51544285715 done, 11.2 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-47.json | Gold or Silver? In 1896, America Fought an Election Over Its Money. | collage v2, 16 to 1 poster, Puck and Judge 1893-96 cartoons, Coxey's Army, Klondike stereographs, ratio bars | 51547107227 done, 11.1 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-48.json | In 1971, Nixon Cut the Dollar Loose From Gold. By 1980, Inflation Hit 14%. | collage v2, Mount Washington Hotel, Connally 1971, Ford and Carter, gasoline lines, Volcker 1983, inflation bars | 51550170322 done, 10.8 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-49.json | America's Savings and Loans Collapsed in the 1980s. Taxpayers Paid Up to $124 Billion. | collage v2, thrift branches 1939-1982, Home Loan Bank Board 1937, Houston skylines 1980, insurance-gap and growth bars | 51551797038 done, 10.6 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-50.json | A Cabinet Secretary Took $100,000 in a Satchel. It Became the Teapot Dome Scandal. | collage v2, Teapot Rock, Fall, Sinclair and Doheny 1921-29, Senate hearing photos, 1924 teapot cartoons, bribe and sentence stats | 51553477559 done, 10.9 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-51.json | In 1933, America Paid Young Men $30 a Month to Plant Trees. 2.5 Million Signed Up. | collage v2, FSA CCC crews 1935-41, Hoovervilles and dust storms, Fechner portraits, pay and enrollment bars | 51556688083 done, 10.4 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-52.json | On Black Sunday, 1935, a Wall of Dust Hit the Plains at 60 MPH. Then 2.5 Million Left. | collage v2, FSA Dust Bowl photos 1935-39, Black Sunday timeline and wind bars, Bennett 1936, refugee portraits | 51558536931 done, 10.4 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-53.json | In 1932, 20,000 Veterans Camped in Washington for Their Bonus. The Army Burned Them Out. | collage v2, Bonus Army camps and marches 1932, Coolidge 1924, Patman, MacArthur, Senate vote bars, Anacostia fire | 51560103990 done, 10.2 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-54.json | In 1943, Americans Needed Coupons to Buy Sugar, Shoes and Gas | collage v2, FSA/OWI photos 1942-43, ration boards, shoe store lines, gas stickers, points bars | 51562591438 done, 11.0 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-55.json | In 1920, a Horse-Drawn Wagon Exploded on Wall Street. It's Still Unsolved. | collage v2, Bain news photos 1919-20, Palmer Raids, Morgan building, blast bars, flyers | 51565979926 done, 10.2 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-56.json | A Bank for Freed Slaves Took In $57 Million. Then It Collapsed in 1874. | collage v2, Freedman's Bank building, Douglass portraits, Freedmen's Bureau engravings, 1873 panic, Treasury Annex | 51569032080 done, 10.8 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-57.json | America Built 2,700 Liberty Ships in 4 Years. Some Took Just Days. | collage v2, OWI shipyard photos 1943, Kaiser Richmond women welders, ship size bars, merchant marine | 51570584366 done, 10.7 min video | 16 | artifact, 2 days |
| episodes/2026-12-24-58.json | America's 1930 Tariff Hit 59%. Here's What Happened Next. | clean v1 (first), hook: number | 51587920593 done, 10.3 min video (43 min build, every frame drawn) | 44 | artifact, 2 days |
| episodes/2026-12-24-59.json | Before 1934, You Needed 50% Down. Here's How the Modern Mortgage Was Born. | clean v1, hook: scene | 51595035652 done, 10.3 min video (34 min build) | 35 | artifact, 2 days |
| episodes/2026-12-24-60.json | Why Do Americans Retire at 65? It Wasn't Bismarck. | clean v1, hook: question | 51595910920 done, 10.3 min video (29 min build) | 30 | artifact, 2 days |
| episodes/2026-12-24-61.json | Tipping Was Once Illegal in America. Here's How It Took Over. | clean v1, hook: myth | 51597961982 done, 10.3 min video (35 min build) | 37 | artifact, 2 days |
| episodes/2026-12-24-62.json | A 74-Year-Old General Drew the Plan That Won the Civil War | clean v1 + atlas maps (first, 16 map scenes), hook: flashforward | 51603270134 done, 10.7 min video (28 min build) | 29 | artifact, 2 days |
| episodes/2026-12-24-63.json | In 1946, America Secretly Offered $100 Million in Gold for Greenland | clean v1 + atlas maps (12 map scenes), hook: number | 51608195570 done, 10.7 min video (44 min build) | 45 | artifact, 2 days |
| episodes/2026-12-24-64.json | He Faked $64.8 Billion for Years. Here's How Bernie Madoff Got Away With It. | clean v1 + atlas maps (4), person-centred, first with Commons photos, hook: scene | 51626426216 done, 10.5 min video (40 min build) | 41 | artifact, 2 days |
| episodes/2026-12-24-65.json | How a Few Trees in Ohio Blacked Out 50 Million People | clean v1 + atlas maps (6), event + science (grid, line sag), 2000s, hook: question | 51631848934 done, 10.5 min video (27 min build) | 27 | artifact, 2 days |
| episodes/2026-12-24-66.json | America Stopped Making the Penny. Here's What Changes When You Pay Cash. | clean v1 + atlas maps (2), recent news + money history, hook: stakes | 51633924246 done, 10.2 min video (39 min build) | 39 | artifact, 2 days |
| episodes/2026-12-24-67.json | Both Engines Died Over New York. All 155 People Survived. Here's How. | clean v1 + atlas maps (6), person + event + science (bird strike, glide, ditching), hook: scene, retention rework Dec 25 | 51787586762 done, 10.3 min video (31 min build) | 31 | artifact, 2 days |
| episodes/2026-12-24-68.json | Total Solar Eclipses Are a Cosmic Coincidence, and They're Running Out | clean v1 + atlas maps (5), science, hook: myth, retention rework Dec 25 | 51787716010 9.9 min (too short, deleted); 51791571839 failed (upload text over 5,000 chars); 51796117683 done, 10.2 min video (37 min build) | 37 | artifact, 2 days |

## Pause and new direction (Dec 25, 2:07 AM HKT, Ryan)
- Stop after the next video, restart at 8 PM HKT Dec 25. Quality over quantity.
- Wanted: addictive, doomscroll-style retention. Strong hook, constant open loops and curiosity gaps, a reveal or turn every 60 to 90 seconds, a cliffhanger line before each chapter, no slow stretches, tight pacing. Self-review every script for retention before rendering and cut what drags.
- Waiting for that pass: Flight 1549 (2026-12-24-67) and eclipses (2026-12-24-68), both already fact-checked.

## Cleanup (Dec 25, 2:20 AM HKT, on Ryan's word after he downloaded bundles 1-4)
- Deleted artifacts: bundle-1 to bundle-4 (run 51565590332) and the 58 episodes-* artifacts that held only those 54 episodes, older re-renders included (Wrigley, Brooklyn Bridge and two others).
- Removed the 54 scripts from episodes/; their records (title, topic, key points, opening, sources, length, render run) are in archive/episodes-1-54.md. Git history still has the full scripts.
- Kept: Wall St bomb, WWII rationing, Freedman's Bank, Liberty ships, and every clean-style episode from the Smoot-Hawley tariff on.
| episodes/2026-12-25-69.json | MH370 Flew for Six Hours After It Vanished. A Satellite Saw It. | clean v1 + atlas maps (9), 2000s mystery + science, written retention-first, hook: number | 51789577144 done, 10.2 min video (31 min build) | 31 | artifact, 2 days |
| episodes/2026-12-25-70.json | 33 Men Were Trapped Half a Mile Down for 69 Days. Here's How They Got Out. | clean v1 + atlas maps (2), event + people + NASA engineering, written retention-first, hook: flashforward | 51802630411 done, 11.2 min video (34 min build) | 34 | artifact, 2 days |
| episodes/2026-12-25-71.json | Voyager 1 Went Silent 4 Days Before Making History. Here's How NASA Fixed It. | clean v1 + atlas maps (2), 2026 science + engineering, written retention-first, hook: question | 51805449777 done, 11.0 min video (39 min build) | 39 | artifact, 2 days |
| episodes/2026-12-25-72.json | Everyone Gets His Name Wrong. Nobody Knows Where He Landed. The D.B. Cooper Mystery. | clean v1 + atlas maps (3, US base), first of Ryan's mystery series, FBI records, deceased suspects only, hook: myth | 51807395768 done, 10.5 min video (28 min build) | 28 | artifact, 2 days |
| episodes/2026-12-25-73.json | 10 People Vanished From This Ship. It Kept Sailing Without Them. | clean v1 + atlas maps (5), mystery series #2 (1872), hook: number | 51808918114 done, 10.6 min video (33 min build) | 33 | artifact, 2 days |
| episodes/2026-12-26-74.json | 115 People Vanished From America's First English Colony. They Left One Word. | clean v1 + atlas maps (5), mystery series #3 (Roanoke 1587-90), NPS records, hook: scene | 51812757783 done, 10.7 min video (32 min build) | 32 | artifact, 2 days |
| episodes/2026-12-26-75.json | 5 Navy Planes Vanished. Then the Plane Sent to Find Them Vanished Too. Flight 19. | clean v1 + atlas maps (5), mystery series #4 (Flight 19, 1945), NHHC H-Gram + NOAA, hook: question | 51815254139 done, 11.0 min video (34 min build) | 34 | artifact, 2 days |
| episodes/2026-12-26-76.json | "We Must Be On You But Cannot See You." An Hour Later, Amelia Earhart Vanished. | clean v1 + atlas maps (6), mystery series #5 (Earhart 1937), NARA Itasca log + USCG + NASM, hook: flashforward | 51818137225 done, 10.8 min video (25 min build) | 25 | artifact, 2 days |
| episodes/2026-12-26-77.json | Something Exploded Over Siberia With the Force of a Volcano. It Left No Crater. | clean v1 + atlas maps (4), mystery series #6 (Tunguska 1908, science), NASA + APS + Smithsonian, hook: stakes | 51820008868 done, 10.9 min video (27 min build) | 27 | artifact, 2 days |
| episodes/2026-12-26-78.json | 306 People Vanished With This Navy Ship in 1918. Then Its Sister Ships Vanished Too. | clean v1 + atlas maps (2), mystery series #7 (USS Cyclops 1918), NHHC H-Grams + Naval History magazine, hook: number | 51822738658 done, 11.2 min video (39 min build) | 39 | artifact, 2 days |
| episodes/2026-12-26-79.json | America's Biggest Bandleader Got on a Small Plane in 1944. It Was Never Found. | clean v1 + atlas maps (1), mystery series #8 (Glenn Miller 1944), Maxwell AFB + LOC + NWW2 Museum + CU Boulder, hook: myth | 51824071323 done, 10.9 min video (40 min build) | 40 | artifact, 2 days |
| episodes/2026-12-26-80.json | This Famous Diamond Was Sent Through the Regular Mail. Is It Really Cursed? | clean v1 + atlas maps (3), mystery series #9 (Hope Diamond curse), Smithsonian NMNH + Postal Museum + Smithsonian Magazine, hook: scene | 51826186737 done, 10.4 min video (31 min build) | 31 | artifact, 2 days |
| episodes/2026-12-26-81.json | The Army Said It Captured a Flying Saucer in 1947. Here's What the Files Say Fell. | clean v1 + atlas maps (2), mystery series #10 (Roswell 1947), USAF 1994/1997 reports + GAO + NARA, hook: question | 51829275173 done, 10.8 min video |
| episodes/2026-12-26-82.json | Japan Lost 4 Aircraft Carriers in One Day. It Started With a Lie About Water. | clean v1 + atlas maps (4, war map with ships), WWII naval (Battle of Midway 1942), NHHC H-Grams 006-1/006-2 + NHHC toolkit/infographic + National WWII Museum, hook: flashforward | 51831937221 done, 11.4 min video |
| episodes/2026-12-26-83.json | The Dow Fell Almost 1,000 Points in Minutes. Then It Came Back. | clean v1 + atlas maps (2), 2000-now finance (2010 Flash Crash), SEC-CFTC joint report + Schapiro testimony + SEC 2010-216 + DOJ 2015/2016 + CFTC 7486-16 + BNN Bloomberg, hook: number | 51834293918 done, 10.7 min video |
| episodes/2026-12-26-84.json | A Volcano Nobody Could Pronounce Shut Down Europe's Skies for a Week | clean v1 + atlas maps (4, country fills), science/2000-now (Eyjafjallajokull 2010 ash cloud), Smithsonian GVP + NASA EO + EUROCONTROL STATFOR + USGS + UK CAA + NCAS, hook: myth | 51836876656 done, 10.7 min video |
| episodes/2026-12-26-85.json | He Promised 50% in 45 Days. For Months, He Actually Paid. Then Boston Found Out Why. | clean v1 + atlas maps (3), person-centred US financial history (Charles Ponzi 1920), National Archives Prologue + Postal Museum + Smithsonian Magazine + Mass Moments + Pulitzer + SEC, hook: scene | 51839125436 done, 10.8 min video |
| episodes/2026-12-26-86.json | The Soviets Cut Off 2 Million People. So America Fed Them From the Sky. | clean v1 + atlas maps (3, zone + corridors), Cold War war map (Berlin Airlift 1948-49), AFHSO + State Dept Historian + USAFE + Army fact sheet + USAF Candy Bomber, hook: stakes | rendering | | |

## Next ideas (Dec 25, Ryan)
- After the planned list: mystery cases from any era. Lean toward disappearances, unexplained events and historical mysteries (D.B. Cooper, Roanoke, Dyatlov Pass, Mary Celeste type) over gory crimes. Same rules: real images only, sources, no accusations against living people.
- Lesson: the 5,000-character description limit is only checked at build time. Long Commons credits (NASA SVS, Smithsonian) push it over; count credits before pushing.
