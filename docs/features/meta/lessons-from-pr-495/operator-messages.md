[operator-messages] 1 transcript(s) read, 2365 line(s)
Typed by the operator:
- [2026-12-13T16:18:41.796Z] Regarde le Slack Guild Future of Software, le thread You Don't Need Skills de Thomas Walter, et réfléchissons ensemble à est-ce que ce serait pas possible de pas avoir besoin du tout de skills sur borso.fr à part d'Antotsu et Kaizen, mais d'améliorer le harnais, la DevX, la codebase pour que tu te trompes jamais. Tu vois ce que je veux dire? Et idéalement les hooks, mais pas les hooks Claude, les hooks Git. Tu peux réfléchir beaucoup là-dessus et me poser des questions super pertinentes s'il te plaît. Et surtout proposer des choses. Mais d'abord lis le thread complet et les articles proposés. Regarde les images aussi, parce que Tico il a envoyé pas mal d'images dans ce thread.
- [2026-12-13T16:52:28.815Z] Non, Writing for Agents, il faut qu'il reste. Transformer en CLI ADR, c'est pas mal. Blueprint aussi. Mais il faut quand même pouvoir injecter les blueprints au moment du plan. Technical Validation et Visual Validation, bah il faut quand même peut-être des agents, non? Et faire du message d'erreur le skill, oui, mais ça va faire beaucoup de tokens, non? C'est vrai que ce serait cool de ne pas avoir besoin de reviewer, mais pour l'instant c'est utopique, je pense. Le 5, je suis super d'accord avec toi. Le 6 aussi. Le 7, je suis pas d'accord parce qu'il y a des checks qui sont trop longs. C'est un problème de DevX, mais je veux pas lancer mes tests end-to-end quand tu dev en local. C'est trop long et en vrai, tu te trompes jamais sur les tests end-to-end. Tech Lead Orchestrator, on peut le supprimer tout simplement. Mais Feature Pipeline, ouais, c'est celui qu'on utilise. Et en fait, on voudrait juste pouvoir lancer le migrate, le workflow. Ouais, c'est ok que tu puisses merger. Tu peux laisser le Claude en vrai quand même. Mon motif principal c'est fiabilité, coût en token. R&D et portabilité vers un autre harnais / vers Talos qui travaille sur borso.fr par exemple. Oui, les chaînes spec plan validation restent obligatoires. Impeccable, est-ce que tu peux savoir s'il a été utilisé? J'en ai écrit aucun à la main, mais c'est bête, skill bench. Comme truc, parce qu'on les a fine-tunés, ces skills. Non, suppression directe, c'est bien, ouais.
- [2026-12-19T10:46:43.488Z] Dans la même idée, regarde le Slack guilde future of software, Anthropic a publié des guidelines. Applique les
- [2026-12-19T11:07:51.996Z] Tu ne fais qu'ajouter des choses là
- [2026-12-19T11:07:58.199Z] Je veux que tu supprimes !!!!
- [2026-12-19T11:08:32.173Z] Non pas plus que supprimer, tu over corriges. Mais c'est censé rendre les skills plus light
- [2026-12-19T11:30:22.050Z] Non c'est bon. On a des lint sur les skills et agents ?
- [2026-12-19T12:19:27.961Z] Plafond de caractères par skill plutôt.   Ce genre de checks qu'on doit faire, est ce qu'on pourrait plutôt empêcher structurellement que le défaut existe ?
- [2026-12-19T12:25:17.780Z] 5000.
- [2026-12-19T12:27:28.589Z] 1. Super, et tu peux exécuter des ls et des help de commandes pour voir ce qui est dispo.  2. Parfait exactement. Et noter dans Claude.md que les skills s'enchaînent de telle manière, et stocker plusieurs workflows si besoin.  3.  Oui super, implem et teste.
- [2026-12-19T12:33:14.271Z] Le --help doit contenir uniquement des choses comme raison et objectif, pas contenu. Le texte est toujours obsolète face au code
- [2026-12-19T12:56:54.925Z] Du coup working conditions est unused ? Rien ne l'utilise ?
- [2026-12-19T12:57:11.291Z] Et oui à ta question
- [2026-12-19T15:28:41.111Z] J'ai merge. Fix main
- [2026-12-19T16:51:45.517Z] Merge, pourquoi tu as besoin de moi ?
- [2026-12-19T17:03:36.592Z] À ta question juste au-dessus.
- [2026-12-19T17:04:24.638Z] Oui, tu dois pas me demander.
