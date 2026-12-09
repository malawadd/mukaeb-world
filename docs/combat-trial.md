# Elastic Combat Trial

From the development title menu, open **Animation Preview → Combat Motion → Elastic Trial**, then choose **Start sparring**. Dad fights back in a short, nonlethal practice round. The same round runs in **2.5D** and **3D**. Use **Pause** to inspect the stance and **Restart round** for another pass.

| Action | Keyboard |
|---|---|
| Move relative to Dad | WASD or arrow keys |
| Cut, follow up, or take an opening | J |
| Hold guard | L |
| Dodge sideways, or backstep with neutral movement | Space |

The touch panel provides the same actions. **Effects**, **Impact pause**, and **Sound** let you compare how much each layer contributes to the exchange. A late press is held for up to six 60 Hz ticks. Confirmed contacts can pause movement for three to five ticks while the controls still accept the next input.

## A short playtest

1. Start with effects and sound off. Stay at the edge of Dad’s reach and watch his feet and sword. The overhead should give you time to choose a response. The quicker sweep should read clearly from its different direction and posture.
2. Hold guard through one attack. Then raise it close to contact on another attack. Look for a stronger interruption and a chance to answer with a riposte after the timed guard.
3. Dodge a tell, then strike while Dad recovers. Repeat a little farther away and see whether the missed cut leaves you exposed long enough to feel the spacing decision.
4. Tap a second cut late in the first swing. The follow-up should come out once at the next opening. When Dad gets interrupted, his original swing should stop dealing damage.
5. Repeat with impact pause and sound enabled. Check that the moment of contact becomes easier to read and the next deliberate input still comes through.

## Developer references and trial decisions

| Developer finding | Elastic Trial application |
|---|---|
| Ubisoft’s Loïc Gounon points to Rayman’s glove leaving the body and the body leaning into the punch. Marco Renso describes testing expressive poses against the clarity required by responsive controls. [Ubisoft developer interview](https://80.lv/articles/how-ubisoft-rebuilt-rayman-legends-in-3d-with-over-7-000-handcrafted-animations) | The hand leads selected attacks while Mukaeb’s cube tilts and the grounded foot carries the shift. The sword stays in the grip through movement and recovery. |
| Skullgirls animator Mariel Cartwright breaks a move into anticipation, a fast transition, an expressive key, and return. Unequal holds emphasize those beats, and Cartwright couples impact with a brief hold on the combatants. [GDC Animation Bootcamp slides](https://media.gdcvault.com/GDC2014/Presentations/Cartwright_Muriel_Animation_Bootcamp_Fluid.pdf#page=21) | Dad’s overhead and sweep get distinct loading poses. Confirmed contact drives the response. Recovery carries the follow-through into the next stance. |
| Norm Nazaroff explains that a short input buffer preserves intent near the end of a committed action, while a larger one can make actions feel unexpected. God of War combat designer Eric Williams describes choosing cancellation windows relative to the contact frame. [Nazaroff on input latency](https://www.gamedeveloper.com/design/opinion-dealing-with-designer-input-latency) · [Williams on attack cancels](https://www.gamedeveloper.com/game-platforms/combat-canceled-i-god-of-war-i-action-game-design) | Keep one late attack press for the next legal cut. The swing keeps a vulnerable recovery after a miss. |
| Masahiro Sakurai illustrates how a brief pause emphasizes impact and explains why returning to normal speed quickly preserves the effect. [Stop for Big Moments](https://www.youtube.com/watch?v=OdVkEOzdCPw) · [Eight Hit Stop Techniques](https://www.youtube.com/watch?v=tycbMSjDDLg) | Use a short, optional impact pause at confirmed contact. Input handling continues during the pause so a deliberate follow-up survives. |
| Santa Monica Studio’s Mihir Sheth describes how enemy positions affected visibility and players’ confidence. His team separated the distance at which enemies wanted to stand from the space their bodies occupied. [God of War combat design slides](https://media.gdcvault.com/gdc2019/presentations/Sheth_Mihir_EvolvingCombat.pdf#page=53) | Dad’s approach, attack, and reset leave space for a visible blade path and a sidestep. The trial frames both fighters and their feet together. |

Timings, spacing, and input windows are Mukaeb starting values. Judge them through repeated blocks, misses, and follow-ups in both views before promoting them to the story duel.
