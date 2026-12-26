[operator-messages] 1 transcript(s) read, 20215 line(s)
Typed by the operator:
- [2026-12-22T23:25:04.832Z] Est-ce que tu as le bon sentry account pour borso.fr connecté ?
- [2026-12-22T23:26:53.319Z] Regarde toutes les erreurs sentry et les temps de réponses moyen et p95. Regarde dependabot. Met à jour les 3S dashboard, est-ce que tu peux en faire un artifact qui pull cette data tt seul ? Et ensuite améliore l'app pour reprendre le contrôle sur ces indicateurs qui ne me semblent pas bons
- [2026-12-22T23:43:25.174Z] il y a beaucoup beau coup trop de texte dans ce dashboard
- [2026-12-22T23:50:00.814Z] ne loosen pas les tests, mais rend les beaucoup plus rapide et tu pourras merge
- [2026-12-22T23:59:03.705Z] attention une autre session, invariant produit, trvaillle aussi. contacte la mais continuez tt les 2 de travailler, juste syncez vous
- [2026-12-23T00:03:32.742Z] connexion reste ouverte ? A une lambda qui a 15min d'esperance de vie ?
- [2026-12-23T00:04:02.977Z] est-ce que c'est une vraie éradication ?
- [2026-12-23T00:22:49.877Z] Mettre à jour le contrat
- [2026-12-23T00:51:17.809Z] Tu dois décider si tu peux merge : si aucun controle n'est loosen et que tu n'as pas changé les produits, tu peux. Sinon attend moi demain
- [2026-12-23T01:01:08.508Z] une coupure réseau c'est un pb si ça casse des choses, comment pragma peut être sur que chaque data est résilient ? (c'est pas le cas, fais un diagramme causal, fix la cause, eradique la avec de la prevention of occurence)
- [2026-12-23T07:58:40.429Z] À quoi ressemblerait l'écran ? Ouvre la PR
- [2026-12-23T08:05:17.523Z] Mais il sert à rien cet écran non ?
- [2026-12-23T08:05:32.404Z] Enfin je te l'ai pas demandé ?
- [2026-12-23T23:44:22.849Z] Sur Pragma, quand j'étais en concert, jeudi dernier, j'ai quand même eu l'impression qu'il manquait des trucs, genre la setlist elle était pas dans le cache, je pense. Ou les transitions étaient pas dans le cache. Donc regarde s'il y a vraiment tout dans le cache. Profites-en. Et après, il va falloir merger quand même, parce qu'il y a... Enfin, faut que tu te synchro avec un variant produit, mais ce serait cool de merger. Et attention, parce qu'il y a des choses qui ont été merge en main depuis.
- [2026-12-23T23:47:30.962Z] Et oui, effectivement, on stocke pas le gagnant, ça c'est pas top. Faudrait le faire, mais dans une autre session après que tu aies mergé ça.
- [2026-12-24T00:27:55.346Z] celui (ceux) du tirage au sort sur pragma parmi les participants
- [2026-12-24T00:53:00.939Z] setlist à jour : j'ai l'impression que ça traduit un pb plus profond si on doit faire ça au cas par cas non ? sur le tirage au sort, si pcq j'ai pu le faire mais surement seulement en front ?
- [2026-12-24T00:59:47.620Z] Oui, très bien, lance cette session après le merge. Mais en gros, enfin, ça existe déjà. Il y a plein d'apps qui sont offline first. Et elles ont forcément des clients d'API utilisables. Et probablement que Stack Query est capable de faire du offline first d'une certaine manière. Donc je veux pas que ce soit trop qui code les choses qui font que ça fonctionne, tu vois. Je veux plutôt que ce soit réutiliser des trucs standards. Globalement, quand il y a des sujets comme ça qui sont complexes et pourtant qui sont probablement déjà traités par l'industrie, autant réutiliser. Et ça, j'aimerais bien que tu t'en souviennes. Pas en utilisant la mémoire, parce que la mémoire c'est nul, mais en écrivant ça dans la codebase.
