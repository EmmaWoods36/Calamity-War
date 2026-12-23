#!/usr/bin/env python3
"""One entry per special move (v1.43, Amber: "special moves should be unique").
Run from the repo root: python3 tools/signatures.py   -> writes the sg_* clips and the move sets into assets/anim/library.json

  move   take[@contact][~]  [L R > L R]  [l lean] [t turn] [c sink] [b=x,y,z blade at the hit] [bw=x,y,z blade in the wind-up]

take: a capture (TAKES below, or any clip id). ~ mirrors it. L R are the arm shapes for the left and right arm, wind-up > hit;
'.' leaves the arm to the performer (a sword arm is normally left alone). The shapes are ARM in engine3d/animlib.js:
F straight ahead  U straight up  V up and ahead  O out to the side  Q side, forearm up  T both high and wide  N down  M low and wide
B behind  H chambered at the hip  C at the chest  X crossed in front  Y over the head  E by the ear  G to the ground  S palm up
A hand on hip  K before the face  W swept across  L low and ahead  J arms wide, reaching in  D pressing down  R framed at the chest  Z high behind
A rush line (move = a b c d) is the string a super throws; the last one is the finisher."""
import json, re, sys
TAKES = {  # code: (clip id, contact, recover)
 'jb':('punching_1',.57,.7),'lx':('punching',.6,.74),'rx':('hook_punch',1.0,1.14),'hk':('hook',1.0,1.15),'up':('surprise_uppercut',1.13,1.35),'hb':('illegal_headbutt',.93,1.1),
 'hd':('headbutt',.8,.95),'el':('elbow_punch',.6,.8),'ie':('illegal_elbow_punch',.75,.92),'mp':('mutant_punch',.33,.45),'f1':('fist_fight_b',.87,1.0),'f2':('fist_fight_b',1.23,1.36),
 'f3':('fist_fight_b',2.05,2.2),'f4':('fist_fight_b',2.95,3.1),'f5':('fist_fight_b',3.72,3.86),'p1':('punch_to_elbow_combo',1.3,1.45),'p2':('punch_to_elbow_combo',3.1,3.28),
 'b1':('punching_bag',.87,1.0),'b2':('punching_bag',1.2,1.34),'b3':('punching_bag',2.03,2.16),'mk':('mma_kick',.67,.85),'m1':('mma_kick_1',.9,1.05),'bk':('kicking',1.2,1.36),
 'sk':('side_kick',.7,.86),'dk':('drop_kick',1.4,1.6),'hu':('hurricane_kick',.5,1.4),'fk':('flying_knee_punch_combo',.8,1.0),'fj':('flying_knee_punch_combo',1.25,1.45),
 'bf':('back_flip_to_uppercut',3.5,3.75),'sn':('snatch',.7,.95),'ls':('leg_sweep_2',None,None),'to':('toss',1.38,1.6),'js':('jump_slam',1.66,1.95),'fx':('flex',2.4,3.0),
 'rm':('ram',1.2,1.45),'er':('elbow_ram',.6,.8),'gr':('grab_reach',1.1,1.4),'gm':('grab_and_slam',None,None),'si':('shoot_in',1.1,1.3),'ml':('mutant_leap',1.62,1.8),'mw':('mutant_swipe',1.0,1.2),
 'mb':('mutant_bellow',1.3,1.5),'pr':('parry_high',.3,.5),'st':('medium_step_forward',.55,.8),'oi':('offensive_idle',.5,.9),'wi':('warrior_idle',.6,1.0),'pw':('ss_power',.62,1.6),'gp':('gs_power',1.9,2.3),
 'gz':('gs_plunge',2.5,3.3),'sz':('ss_plunge',1.8,2.3),'pb':('palm_blast',1.0,1.14),'pl':('palm_blast_l',.6,.74),
 'sf':('sword_forehand',.47,.6),'sb':('sword_backhand',1.2,1.33),'sv':('sword_heavy',2.6,2.8),'th':('sword_thrust',1.0,1.14),'ri':('sword_rise',1.13,1.35),'so':('sword_outward',.87,1.0)}
LIFT = {'flying_knee_punch_combo':.35,'jump_slam':.4,'drop_kick':.6}   # captures that jump higher than a fighting game should
NEW_SRC = {'mx_gs_plunge':'sword/gs_plunge','mx_ss_plunge':'sword/ss_plunge','mx_flex':'move/flex','mx_toss':'move/toss','mx_jump_slam':'move/jump_slam'}
NEW_CLIP = {'gs_plunge':('mx_gs_plunge','real'),'ss_plunge':('mx_ss_plunge','real'),'flex':('mx_flex',None),'toss':('mx_toss',None),'jump_slam':('mx_jump_slam',None)}
SPEC = r"""
[rai]
katanaDraw        ss_run      A . > B .   t.2
returnCut         gs_low      . . > O .
bakuhatsu         jb          H C > A F   t.25
risingBakuhatsu   bf          . G > . U
voidCalamity      st          X X > F F   l.1 c.05
hyperAwareness    pr          C N > K B   t-.3
awarenessStrike   p2
mimicry           oi          N N > K K   l.12 c.03
bakuhatsuInfinite sn          G G > T T   l-.25
darkFang          ss_lowrun   B . > O .   l.15
overflow2         ms_low      B B > J J   l.25 c.08
darkFang =        so sf gs_low sb ss_turn gs_cross | ss_leap
overflow2 =       mw hk rx mw~ up el | js
[nico]
bathynomus        ss_turn     B . > F .
vulcanStrike      ss_plunge   . . > . .   b=.15,-.9,.4 bw=.2,1,-.1
cancel            pr~         X X > O O   c.06 l-.1
vulcanBarrage     ss_lowrun
predatorsHunt     ss_crouch   B B > B .   c.06 l.15
twinFang          ss_combo    X . > O .
vulcanBarrage =   ss_run ss_hilt ss_lowrun ss_turn | ss_drop
predatorsHunt =   ss_crouch ss_turn ss_lowrun so ss_run | ss_leap
twinFang =        ss_run nico_martelo_2 ss_turn nico_armada ss_lowrun ss_kick | ss_drop
[shanti]
durgasGrace       wi          C C > V V   l-.08
salonStrike       ie          A A > A O   t-.7 l.15
salonBind         st          B B > S W   t.35
salonShield       oi          X X > Q Q   t.6 c.04
durgasJudgment    mk          C C > O K
divineGrace       wi~         C C > C U   l-.05
durgasFinal       bk          Y Y > O O
durgasJudgment =  mk m1~ | bk
divineGrace =     sk bk mk | m1
durgasFinal =     m1 sk bk mk~ mk | dk
[adrian]
hyperAwareness    gs_parry    A . > A .   t-.2 b=.3,.95,.1
awarenessStrike   gs_cross
durgaCutter       gs_flat     B . > O .
swiftDraw         ss_run      H . > B .   l.12
elementalStrike   gs_down     . . > . .
fourSeasons       gs_spin
mastersLesson     ss_turn     B . > B .   t.15
fourRealms        gs_power
fourSeasons =     gs_flat gs_low_m gs_down gs_flat_m | gs_leap
mastersLesson =   ss_run gs_flat_m ss_turn gs_low gs_cross | gs_down
fourRealms =      gs_spin gs_low gs_slide gs_cross | gs_leap
[malachai]
hyperAwarenessA   wi          N N > C K   l-.06
chainPunch        lx
kaniBurstM        sn          G G > O O   l-.15
dragonPalm        rx          . H > C F   c.09 l.12
skyDragon         up          . G > A U   l-.12
slowField         st~         Y Y > D D   c.08
dragonsLesson     oi          N N > S B   l-.05 t-.25
lessonStrike      b3          H H > H F   c.05
temporalPalm      jb          C H > F K   t.15
blackImpact       f5
dragonsDomain     wi          C C > M M   c.12 l-.05
timeLock          oi~         U N > C N   t.25
qahrM             wi          B B > F B   l.05
dragonKing        f1
slowCollapse      oi          T T > C C   l.14
pitchBlackUlt     mp          B H > O F   l.2 c.06
dragonKing =      jb rx b2 p1 hk | up
pitchBlackUlt =   mp hk f2 el rx~ p2 | js
[rikku]
quickDraw         ss_hilt     H . > B .
silentFang        ss_lowrun   K . > B .   c.05
shinobiSweep      ls~         . . > B .
crescentSlice     ri          . . > O .   t.3
tantoThrust       th          H . > B .   l.2
predatorStrike    ss_leap     B . > J .
facsimile         oi          C C > K F   t-.2
facsimileArt      st          F K > K F   t.35
shadowHunt        ss_crouch   B . > O .   l.1
thousandCuts      ss_turn     X . > O .
facsimileForm     ss_combo    K . > K .
shadowHunt =      ss_crouch ss_hilt ss_lowrun so | ss_leap
thousandCuts =    sf sb ss_turn ss_crouch so ss_hilt | ss_drop
facsimileForm =   ss_hilt so ss_run sb ss_lowrun | gs_spin
[mani]
stretchBlade      th          O . > B .   t.35 l.2
elasticPursuit    ss_run      B . > F .   l.2
whipEdge          so          Y . > O .   t.4
spiralFang        ss_leap     . . > . .
twistedMoon       ss_turn     U . > M .   t-.3
flexibleGuard     pr~         Y A > Q A   t.5 l-.25
flexStrike        ss_over     Z . > B .   l-.15
serpentSlash      ss_combo    S . > J .   c.06
ribbonCutter      ss_lowrun   O . > U .
coilingDragon     gr          Y Y > W W   t.3
impossibleAngle   sb          Y . > U .   t-.6 l-.2
flexibleReality   wi          U U > T T   l-.3
dancingSerpent    ss_crouch   U . > Z .   t.3
yogaMastery       wi~         C C > U U   c.1
infinityCoil      gs_spin     U . > O .
ribbonCutter =    so sb ss_turn | ss_leap
dancingSerpent =  ss_turn so ss_combo ss_crouch | gs_spin
infinityCoil =    th ss_turn ss_leap sb so ss_run | ss_combo
[diego]
twinFangD         ss_run      B . > W .   l.1
risingPredator    ri          . . > B .   l-.15
crossFang         gs_cross    X . > O .
tkPull            oi          F F > C H   t-.3 l-.1
tkPush            st          H C > F A   t-.4 l.12
gravitySlam       sn~         U B > D B   l.2 c.08
bladeOrbit        wi          M M > Q M   l-.05
tkCrush           oi~         F B > K B   l.05
huntingGround     st~         B B > G B   c.14 l.25
tagAssault        rm          B B > B B   l.35
darkPredator      fx          B B > M M   l.25 c.1
esplanadeUlt      wi          N N > O U   l-.15 t.2
esplanadeUlt =    ss_lowrun gs_cross ss_run ss_crouch so ss_turn | gs_plunge
[akila]
hyperAwarenessA   wi          M M > S S   l-.1
straightLead      jb          . . > . B
sideKick          sk          . . > . .
kaniBurst         js~         . . > M M
intercept         oi          C C > F E   c.05 t.3
interceptStrike   b1          . . > . B
monkeySweep       ls
skybreaker        gs_low_m    . . > . .
fiveOpenings      f2
whirlwindStaff    gs_spin     Y . > O .
crushingPole      sv
stopHit           pr          N N > A F   t-.5
stopHitStrike     bk          . . > B B
eightWinds        lx          . . > U .
masterFundamentals oi~        C C > R R   c.07
infiniteLesson    wi          B B > S A   t.2
durgasPole        th          F . > F .   l.3 t.2 c.08
fiveOpenings =    jb rx b2 | sk
eightWinds =      jb gs_low mk gs_flat_m up | gs_spin
[akira]
straightBlast     punching_bag@1.2
fingerJab         lx          . . > F H
crossfire         f2          . . > E .
liverShot         f1~
bakuhatsuStrike   rx          . . > E .   l.12
bakuhatsuRush     f3
bakuhatsuUpper    up~
bakuhatsuDrop     ie
interceptA        oi          E E > L E   t.2
interceptAStrike  b1          . . > F E
phantomPressure   er          . . > . .
clinchKnee        gr          V V > R R   c.03 l.1
blindSpot         hk~         . . > . .
bakuhatsuCombo    p1
replaceBarrage    b1~
hyperAwarenessA   oi~         N N > E L   c.05
hojukosFinest     b3          whole
bakuhatsuRush =   rx hk p1 | rx
bakuhatsuCombo =  jb rx hk mk | up
replaceBarrage =  b1 b2 el mk hk~ f1 | m1
hojukosFinest =   jb rx f1 bk p2 mk | fk
[shinichi]
precisionCut      sf          H . > A .
indigoFlash       ss_run      H . > H .   t.2
voidStep          sb          H . > B .   l.15
crescentDivide    ss_turn     H . > O .
skyBreakerS       ss_kick
measuredStrike    gs_parry    H N > H H   t-.35 b=-.2,-.25,-.95
measuredDraw      so          H . > H .   l.1
fallingStar       ss_over     . . > B .
silentDraw        ss_lowrun   H . > H .   c.05
breathOfSteel     wi          H H > K H   l-.05
precisionDecides  th          . . > K .   t.15
kenEnhancement    gs_power    K K > K K   b=0,.98,.15
firstChallenge    ss_crouch   H . > H .   t.2
silenceSharpens   ss_hilt     K . > H .
setTheStandard    gs_low      H . > B .   l.12
firstChallenge =  so sb sf | ss_run
silenceSharpens = sf ss_turn sb ss_kick ss_run | ss_over
setTheStandard =  so sf gs_low sb ss_lowrun | gs_down
[yuta]
quickStab         th          B . > B .   l.12
daggerToss        to
flashLunge        ss_lowrun   B . > J .   l.2
ankleCutter       gs_low      B . > G .   c.12
vaultStrike       vault_slash
blurCounter       pr          X X > B B   c.1 l.2
blurStrike        sb          B . > O .   t-.3
hundredCuts       ss_hilt     E . > E .
risingFang        ri          B . > M .   t-.2
overdrive         oi          B B > B B   l.35 c.1
phantomRush       ss_run      B . > E .   l.2
twinPurgatory     ss_crouch   X . > T .
overdriveMax      fx~         M M > B B   l.3 c.12
zeroSecond        ss_turn     B . > J .   c.06
phantomRush =     ss_crouch ss_turn sb | ss_run
twinPurgatory =   ss_run ss_crouch sf ss_hilt ss_lowrun | ss_leap
zeroSecond =      sb ss_lowrun so ss_crouch ss_turn ss_run | ss_drop
[daisuke]
flashJab          jb          . . > . E
lightningBolt     lx          H E > F E   l.05 t-.15
thunderclapPalm   rx          O O > R R   l.1
risingThunder     up          . . > H .   t.2
groundCurrent     js          . . > G G   l.1
skyStrike         oi          N U > A N   l.05
redirectLightning oi~         F N > K M   t-.25
redirectBlast     st          K M > A F   t.35 c.05
chainLightning    b3          W W > O F
overcharge        wi          M M > E E   c.1 l.1
stormKicks        hu
thousandVolts     f3~
splitBlade        gs_flat_m   . . > O .
lightJudgment     wi          Y N > U V   c.06
heavensWrath      sn          G G > U U   l-.12
thousandVolts =   lx mk rx bk f1 | m1
heavensWrath =    up sk f2 mk~ hk hu | bf
[miwa]
windBlade         so          O . > O .   l.05
blueFang          th          Y . > Z .   l.25
airSever          ss_leap     . . > U .
trueLoyalty       gs_parry    C C > C K   b=.95,.2,.2
loyaltySlash      ss_turn     C . > Q .
crosswind         ss_combo    W . > O .
cycloneGuard      gs_spin     T . > T .
featherCutter     sf          U . > F .   t.25
spiritBlade       wi          S K > S N   b=0,-.9,.4 bw=0,1,0
fukai             oi          C C > S S   c.09 l.05
windAndSteel      ss_run      Q . > O .
tempestFang       ss_hilt     Z . > J .
loyaltyWeapon     wi~         C C > C C   c.12 b=0,1,.1
windAndSteel =    so ss_run ss_turn | ss_combo
tempestFang =     ss_combo sf so ss_leap | gs_spin
loyaltyWeapon =   sb so ss_turn gs_low_m sf | ss_leap
[michelle]
chemicalPalm      b1          H A > F A   l.08
cycleFormula      wi          C C > K A   t-.25
toxicMist         to~         . . > . A
remedyMist        wi          C C > S O   l-.08
sedativeTouch     jb          A . > L A   l.1
adrenalSurge      oi          E C > N E   l-.12
heartSnare        st          C C > S A   l.1 t.2
neurotoxin        ie~         . . > A .
antidote          oi~         S C > C C   l.12 c.03
chemicalCatastrophe f2        A H > A F
perfectFormula    wi~         M M > V A   l-.12
chemicalImbalance sn          G G > V V   l-.08
chemicalCatastrophe = jb ie sk rx | m1
chemicalImbalance =   b1 ie~ lx b3 | to
[awar_aries]
kingsKnee         fk          . . > A .
eclipseShot       gun_shot    . A > F N   t.2
eclipseBarrage    gun_shot@.5 . K > F K   c.05 l.06
executionRound    gun_shot@.62 . B > F B  t.4 l-.06
tyrantCutter      ss_lowrun   A . > O .
bladeAndBullet    so          F . > F .   t-.25
uprisingKick      ss_kick     . . > O .
perfectResponse   gs_parry    A . > A .   t.35 b=.75,.6,.2
responseStrike    sb          A . > F .
noKing            ss_run      A . > A .   l.1
rebellionsEdge    ss_over     A . > O .
vengeanceCannon   gun_shot@.56 C C > F F  c.1 l.14
eclipseRain       gun_shot@.6 . T > L T   l-.1 t-.2
rejectedProdigy   ss_turn     A . > T .
noKing =          so | ss_over
rebellionsEdge =  ss_over so ss_crouch ss_lowrun | ss_drop
rejectedProdigy = so ss_kick ss_turn sb ss_crouch gs_kick | ss_leap
[rose]
goldenLance       th          A . > A .   l.25 t.2
thornRush         ss_run      A . > Z .
imperialCrescent  sf          A . > T .
silentShield      gs_parry    F . > F .   b=-.2,.95,.25
shieldStrike      ss_hilt     F . > O .
burdenOfOne       wi          C C > C A   l.05 c.04
twinFate          th@.94      O . > O .   t-.15
sharedBurden      oi          S S > S O   t-.2 l.1
fateSever         ss_turn     A . > A .
roseGarden        wi          U U > O C   l-.05 t.2
thornedDestiny    ss_crouch   A . > Z .
shieldOfAwar      oi~         F K > V K   c.08 b=.9,.3,.3
oneFate           ss_over     U . > A .
thornedDestiny =  th ss_hilt sf ss_turn | ss_run
shieldOfAwar =    ss_hilt th so | ss_over
oneFate =         th sf th ss_turn ss_crouch | ss_leap
[pierre]
tacticalDraw      so          B . > B .   t.2
doubleTap         ss_combo    B . > B .
blindside         sb          K . > B .   c.05 t-.2
deadAngle         ss_drop
phantomCut        ss_turn     B . > K .   l.1
crimsonArc        ss_crouch   T . > B .
eclipseShotP      ss_run      K . > O .   t-.2
suppressionFire   ss_lowrun   F . > K .
qahr              wi          B B > V B   l-.05 t.2
executionLine     th          F . > B .   t.3 l.15
shadowStrategist  ss_hilt     K . > K .   t.2
warEquation       gs_cross    F . > B .
pathOpens         sf          Q . > B .   l.1
shadowStrategist = so ss_lowrun sb | ss_drop
warEquation =     th ss_combo so ss_crouch | ss_turn
pathOpens =       ss_run sb ss_turn gs_cross so th | ss_leap
[goro]
clubSwing         gs_flat
bullCharge        club_charge
upperSmash        ri          . . > . .   l-.2
groundPound       gs_down~
bellyFlop         js          . . > O O   l.3
notEvenHurt       wi          O O > A A   l-.22
clubBonk          gs_down@.62 A . > A .
earthquakeSlam    gs_down@.68 . . > . .   l.14 c.04 b=0,-.45,1 bw=0,1,-.35
bearHug           gr          O O > J J   l.05
spinToWin         gs_spin~
rageRoar          mb          . . > T T
judgmentG         sv~
unstoppable       fx          T T > E E   l-.1
clubOfJudgment    gs_leap     . . > . .   l.1
judgmentG =       gs_low gs_low_m gs_down | gs_plunge
clubOfJudgment =  gs_low gs_down gs_low_m gs_spin | gs_leap
[mammon]
hornJab           hd
predatorKick      gs_kick
beastClaw         mw          . B > . .
hornBreaker       beast_horns
predatorLeap      ml          . . > . .
wingRush          beast_claws
savageRoar        sword_plant
chimeraFang       mw~         . . > . .   l.12
feast             gr          H H > F R   l.25
skyHunter         gr          G G > U U   l-.15
partialShift      fx          C C > B M   l.2 c.05
beastmansWrath    gs_low      . . > . .   l.1
chimeraKing       mp          O O > J .   l.15
apexOfViolence    fx          . . > J J   l.1
chimeraFang =     mw gs_low | mw~
beastmansWrath =  gs_low gs_low_m gs_down | gs_leap
chimeraKing =     mw hb mw~ gs_kick | js
apexOfViolence =  mw gs_low mw~ gs_down hb | gs_plunge
[dante_aries]
kingsElbow        el~         . . > . .
gravityPress      wi          U A > D A   c.05
conquerorRush     gs_slide
exile             st          C A > O A   t.4
lionCrusher       gr          O N > F A   l.15
floatD            wi          S A > U A   l-.08
sovereignWill     mb          . . > A A
ironThrone        wi~         A A > M A   c.08 l-.1
planetPull        oi          O O > H H   l-.12 b=-.35,-.55,-.75 bw=-.9,.45,.1
judgmentD         gs_leap     A . > . .
kneel             wi          V N > G N   l.1 c.04
royalAura         wi          C C > J J   l-.18
cataclysm         gs_plunge~
warlordsJudgment  gs_low      . . > A .
weightOfKingdom   wi~         T T > D D   l.12 c.07
cataclysm =       gs_flat gs_down gs_low_m | gs_plunge
warlordsJudgment = gs_down gs_spin | gs_leap
weightOfKingdom = gs_spin gs_low gs_kick gs_down | gs_plunge
[diastre]
predatorsClaw     mw          B . > B .
tyrantFist        mp          . . > B .   l.2
predatorRush      beast_tackle
savageUppercut    up          B . > B U   l-.2
crushingGrip      gr~         H B > F B   l.2
fearPulse         mb          B B > B B   l.1
kingsWrath        ml          Y Y > . .
nightmareStrike   p2          Z Z > B .
fearIncarnate     beast_claws~
beastKingsGrip    gr          T T > J J   l.3 c.06
predatorFrenzy    mw~         . B > . J   l.2
dreadDominion     hk          . . > . B   l.1
hallOfFear        fx          B B > T T   l-.2
apexPredatorD     mp~         Z Z > J .   l.3 c.1
predatorFrenzy =  mw mw~ mw | js
dreadDominion =   hk el fk mw rx~ | up
hallOfFear =      mw p1 hk~ mw~ hb | mp
apexPredatorD =   mw~ hk mw fk el rx mw~ | js
[roger]
spikeShot         oi          N N > M M   l-.12
spikeRain         oi          U U > D D   l.16 c.03
spikeCharge       rm          . . > X X   l.25
spikeBurst        st          X X > O O   l.08
savageLeap        js          . . > Y Y
thousandSpikes    oi~         C C > M F   l.08
predatorsRampage  f4          . . > B B   l.15
impalerKing       rm          . . > O O   l.1
predatorsRampage = f5 hd hk f4 | rm
impalerKing =     mp hb f1 rx el mp~ | dk
[dammo]
shadowSpike       st          B N > L N   t-.35
shadowGrasp       sn~         . . > S N   l.1 c.03
shadowRush        rm          B B > N N   l.45
blackFlood        js          . . > M M   l.15
labNightmare      wi          N N > S S   l-.2
endlessDarkness   wi          N N > M T   l-.18 t.15
labNightmare =    oi st wi | fx
endlessDarkness = st sn wi oi | fx
[tenganisha]
phantomArm        rx          Z . > Z F   l.3 t.35
twistedKick       m1          . . > W W
creepingHand      oi~         C A > G A   l.2 c.05
detachedRush      er          O O > N Z   l.3
falseStrike       bk~         . . > N N
unnaturalAssault  oi          C C > C C   l.02
secondTornado     hurricane_kick@.67 O O > O O
tornadoUlt        hurricane_kick@.33 U U > T M
unnaturalAssault = m1 el~ bk~ hd | hu
tornadoUlt =      mk hu m1~ bk sk | dk
[baburu]
burningArc        gs_cross    . . > O .
knightsPursuit    ss_run      F . > B .   l.15
royalExecution    gs_leap     . . > O .
guardiansOath     gs_parry    K . > K .   c.06 b=0,1,0
oathStrike        so          K . > O .
recoveryB         wi          C C > C N   c.12 l.15
crimsonDance      ss_turn     O . > U .
purify            wi          S S > U S   l-.1
burningThrust     th          K . > O .   l.22
secondWind        sn          N N > C E   l-.12
lionheart         wi          N N > C U   b=0,1,0 bw=0,-.5,.8
crimsonSanctuary  ss_plunge   C . > T .   c.04
spearAndShield    st          C C > K F   c.06 b=0,.1,1
fireNeverDies     gs_power    N N > T U   l-.12 b=.1,1,0
crimsonDance =    gs_cross ss_turn ss_over | gs_spin
[machai]
hyperAwarenessA   wi          H H > H K   c.05
heavyDraw         gs_flat     H . > . .   c.04
ironRush          er          . . > X X   l.15
ironUppercut      bf          H . > H .   c.02
ironPulse         js          . . > D D
dragonsStudent    oi          H H > Q H   c.08
studentStrike     p1          . . > H .
ironSkin          wi          X X > N N   c.1
impactBurst       f5          . . > H .   c.04
steelbreaker      gs_down     . . > . .   t.2
executionLineM    b3          H . > H F   l.15
unbreakable       wi          H H > X X   c.12
ironhideRampage   mp          H . > H .   c.06
unyieldingWarrior fx          H H > H H   c.1 l-.1
temperedByWar     si          H H > X X   l.1
steelbreaker =    gs_flat | gs_down
ironhideRampage = b1 f5 hk p1 | gs_low
temperedByWar =   gs_flat f5 el mp | gs_leap
[mahje]
hyperAwarenessA   oi~         C C > S K   c.02
barrierPalm       rx          H H > H F   l.06
barrierWall       oi          H C > F K   l.06 c.04
purpleFlash       b3          . . > H .
barrierPrison     oi~         A F > A K   t.2 c.03
barrierDome       oi          X X > Q Q   c.05
silentJudgment    oi          C C > K C   c.05
judgmentPalm      rx          H C > K F   l.1 c.04
qahrMahje         oi~         C C > A F   t-.2 l.03
qahrChain         f2          . . > C .
rejectionField    sn          X X > Q O   c.02
boundaryCollapse  js
calmMind          oi          C C > C C   c.03 l-.05 t.12
purpleJudgment    mk
fortressQahri     oi          X X > K K   c.07
domainOfMahje     oi~         U U > D D   l.08 c.06
qahrChain =       lx | rx
purpleJudgment =  b3 mk rx | bk
domainOfMahje =   lx rx mk b3 bk | js
[raijin]
hyperAwarenessA   wi          B B > C B   l-.08
warlordJab        lx          . . > . A
kingsFistR        f5          . . > A .   l.12
predatorRushR     f2          . . > A .
thunderKnee       fk@.97      . . > . O
veteranSweep      ls          . . > A A
veteransLesson    oi          B B > F B   t-.3
lessonPalm        b3          B B > B F   l.08
hundredBattleFist b1          . . > . A
warlordCrusher    gr          B B > F Q   l.12
perfectTimingR    pr~         B B > B V   l-.1 t.3
timingPalm        rx          B H > B F   c.02
ironSpirit        wi          Q Q > H H   c.04 l-.05
lionOfKemet       f1          . . > . Z   l.1
veteranSupreme    wi          B B > O Q   l-.12
endedWarlords     oi          N N > B B   l-.12
predatorRushR =   lx mk rx | sk
hundredBattleFist = b1 b2 lx b3 | f5
lionOfKemet =     f1 rx m1 el f2 | fk
endedWarlords =   f5 bk p1 | up
[semuda]
glassGaze         wi          A A > K O   l.12 t-.15
fracturePalm      lx          C C > F Q   l.06
meteorShower      sn          U U > D O   l.12
charmNebula       magic_spell_casting
blackDust         casting_spell
crystalBurst      wide_arm_spell_casting
hallOfGlass       wi          O O > S T   l-.12
oblivion          magic_spell_casting@2.1 T T > F F l-.1 c.06
failedExperiment  fx          K K > E T   l.22
fallenStar        wi          U U > V U   l-.22
fallenStar =      casting_spell sn wide_arm_spell_casting | magic_spell_casting
[kekkushin]
maliceSwarm       ml          N N > J J   l.4
[danpen_shikake]
shadowKnife       sf          B . > K .   l.12
shadowMarkD       oi          B B > L B   c.06 l.1
betweenBreaths    ss_run      K . > K .   c.04
snareOfNight      wi          B B > G G   c.14 l.2
perfectAmbush     oi          B B > K X   c.1 l.1
ambushStrike      sb          B . > J .   l.2
falsePosition     st          N N > X N   t.6
deadEndD          sn          G G > W V   l.05
misdirection      to          . . > K .
phantomPalmD      jb          B B > F B   l.15
hallOfShadows     wi          X X > T Q   l.05
trapBetweenBreaths oi~        U U > G D   c.1 l.15
shadowbound       fx          X X > X X   l.3 c.07
neverHere         ss_hilt     K . > B .   l.1
neverHere =       sf ss_lowrun sb ss_crouch ss_run | ss_drop
[danpen_tokei]
shadowKnife       so          C . > C .   l-.05
shadowMarkD       wi          C C > F C   t-.15
betweenBreaths    ss_hilt     C . > U .
snareOfNight      wi~         U N > W N   t.2
perfectAmbush     wi          U C > U C   l-.03
ambushStrike      ss_over     U . > C .
falsePosition     oi          U U > N U   t-.3
deadEndD          st~         Q Q > R R   l.05
misdirection      rx          U N > C O   t.4
phantomPalmD      lx          U C > S F   l-.05 t.3
hallOfShadows     wi          Q Q > U D   l-.05
trapBetweenBreaths wi         R R > U M   t.15
shadowbound       wi~         N N > Y Y   l-.12
neverHere         ss_plunge   . . > U .   l-.05
neverHere =       so ss_hilt sf ss_turn ss_combo | ss_over
[nikki]
blast             st          K . > O .   t-.3 l.05
rush              ss_lowrun   Q . > Q .
rising            ri          Q . > U .   t.2
ultimate          wi          B B > O O   l-.1 c.05
rush =            so ss_crouch ss_hilt ss_kick | ss_turn
[nox_aries]
blast             st          K K > F S   t-.2 l.04
rush              er          B B > C B   l.2
rising            up          . N > B S   l-.06
ultimate          st          Q M > J F   c.06
rush =            lx ie bk hk | rx
[seccla_aries]
blast             rx          O H > O F   l.18
rush              rm          H H > E E   l.12
rising            bf~         . . > . .   t.15
ultimate          js          . . > F F   c.05
rush =            f2 sk el f5 | m1
"""
def main():
    p='assets/anim/library.json'; L=json.load(open(p)); C=L['clips']; S=L['sets']; Z=L['sources']
    for k,v in NEW_SRC.items(): Z[k]={'file':f'clips/mixamo/{v}.fbx'}
    for k,(src,cut) in NEW_CLIP.items():
        t=next(x for x in TAKES.values() if x[0]==k); C[k]={'src':src,'clip':'mixamo.com','keys':{'contact':t[1],'recover':t[2]},'strike':True,**({'cut':cut} if cut else {}),'note':'v1.43 '+k}
    for k in [k for k in C if k.startswith(('sg_','t_'))]: del C[k]
    for s in S.values():
        for k in [k for k in s if k.startswith('_rush:') or (k.startswith('move:') and str(s[k]).startswith('sg_'))]: del s[k]
    def base(tok):
        m=re.match(r'([\w]+?)(?:@([\d.]+))?(~?)$',tok); code,at,mir=m[1],m[2],m[3]
        if code=='ms_low': code='mw'
        cid,c,r=TAKES.get(code,(code,None,None)); b=dict(C[cid]); b.pop('note',None); b.pop('range',None); b.pop('loop',None); b.pop('hold',None); b.pop('speed',None)
        if c: b['keys']={**({'end':b['keys']['end']} if b.get('keys',{}).get('end') and cid==code else {}),'contact':c,'recover':r}
        if at: d=(r or c or float(at)+.15)-(c or float(at)); b['keys']={'contact':float(at),'recover':round(float(at)+max(.12,d),2)}
        if not b.get('keys'): sys.exit(f'{tok}: no contact time')
        b['strike']=True
        if cid in LIFT: b['lift']=LIFT[cid]
        if mir: b['mirror']=not b.get('mirror',False); 
        if not b.get('mirror'): b.pop('mirror',None)
        return cid,b
    def rushclip(tok):
        cid,b=base(tok); n='t_'+re.sub(r'\W','',tok.replace('~','_m').replace('.',''))
        same={k:v for k,v in C.get(cid,{}).items() if k!='note'}
        if '~' not in tok and '@' not in tok and same==b: return cid
        C[n]=b; return n
    # moves the game itself lifts off the ground: the capture's own jump would be added on top
    kits=open('engine3d/kits.js').read(); air={'rising'}; cur=None
    for l in kits.split('\n'):
        m=re.match(r'  (\w+): \{',l); cur=m[1] if m else cur; m=re.match(r'\s+(\w+):.*?\b(rise|leap|hop):',l)
        if m: air.add((cur,m[1]))
    who=None; seen={}; n=0
    for ln in SPEC.strip().splitlines():
        ln=ln.strip()
        if ln[0]=='[': who=ln[1:-1]; S.setdefault(who,{}); continue
        if ' = ' in ln:
            mv,seq=ln.split('=',1); a,fin=seq.split('|'); S[who]['_rush:'+mv.strip()]=[rushclip(t) for t in a.split()]+[rushclip(fin.strip())]
            key='rush '+seq.split('|')[0]
        else:
            mv,tok,*rest=ln.split(); cid,b=base(tok); g={}; arms=[t for t in rest if t in list('.>FUVOQTNMBHCXYEGSAKWLJDRZ')]
            if arms:
                i=arms.index('>'); w,h=arms[:i],arms[i+1:]; assert len(w)==len(h)==2,ln
                if w!=['.','.']: g['w']=w
                if h!=['.','.']: g['h']=h
            for t in rest:
                m=re.match(r'([ltc])(-?[\d.]+)$',t); q=re.match(r'(bw?)=([-\d.,]+)$',t)
                if m: g[m[1]]=float(m[2])
                elif q: g[q[1]]=[float(x) for x in q[2].split(',')]
                elif t=='whole': b['whole']=True   # plays the capture from its first frame (a flurry before the hit)
                elif t not in arms: sys.exit('? '+t+' in '+ln)
            if g: b['sig']=g
            # an arm given to a cast is not a sword cut
            if g.get('h',['.','.'])[1]!='.' and 'b' not in g: b.pop('cut',None)
            if mv in air or (who,mv) in air or (who,mv) in {('raijin','thunderKnee')}: b['rootY']='none'; b.pop('lift',None)
            C[f'sg_{who}_{mv}']=b; S[who]['move:'+mv]=f'sg_{who}_{mv}'; n+=1
            key=json.dumps([b['src'],b['keys'],b.get('mirror'),g.get('w'),g.get('h'),g.get('t'),b.get('legs')])
        if key in seen: print('SAME',who,mv,'=',seen[key])
        seen[key]=who+'.'+mv
    json.dump(L,open(p,'w'),indent=1,ensure_ascii=False); print(n,'special moves,',len(seen),'distinct')
main()
