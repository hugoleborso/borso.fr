# Provenance

`SKILL.md` and `LICENSE` are verbatim copies from https://github.com/blader/humanizer, by Siqi Chen, under the MIT licence.

- Upstream commit: `772ddef05eaca885ea74a24eb3ff56c96a200a3b`
- Skill version: 5.0.2

To update, download both files at a newer commit, read them whole, and change the two lines above. Vendoring follows [ADR-2026-10-12T2337](../../../docs/adr/2026-10-12T2337-impeccable-is-vendored-as-a-project-skill.md).

## How the skill applies here

- It covers what the operator reads: each artifact, each message, each notification. A document for agents follows `/writing-for-agents`.
- Its examples are English and the operator reads French. The patterns hold in both.
- He has the application in mind, never its code. Name what is on his screen and what he does there. A sentence that needs the code to make sense is rewritten, even when it is exact. « Dans une colonne de hauteur fixe, la partie qui s'étire paie pour tout ce qu'on ajoute » became « Le plateau est le seul élément de l'écran qui peut changer de taille. Si on ajoute quelque chose en dessous, c'est lui qui rétrécit ».
- A comparison shows its difference when the page opens, with no button to press first. Mark on the picture what changed.
