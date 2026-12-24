# Concert sign-up page

pragma.borso.fr becomes a public page where anyone signs up for the next pragma concert. The first use is the 17 December 2026 concert at Punk Paradise, where three free beers are drawn among the registrants. The operator set the scope in the session that built it, and validated the design on mockups ("parfait, on y va", 2026-11-26). This file records that scope so the review has a contract.

## Who it is for

- A fan, on a phone, who opens pragma.borso.fr from a post on social media.
- A band member, who sets the poster, the prize and the message of a concert and draws the winners.

## Use cases

1. A visitor on `/` sees only the next concert, the first one dated today or later. The page has the pragma logo, the concert ticket and one "Je serai là !" button. There is no link to the members' area. With no concert ahead, the page shows an empty state.
2. The ticket always shows the date and the hour large. With a poster, the whole poster shows above a dark band that holds "17", "DÉCEMBRE", "JEUDI" and a clock icon with "20 h". Without a poster, the dark band becomes the top of the ticket, with the day number very large. The poster is never cropped. On a phone, the poster, the date band, the venue, the prize coupon and the "Je serai là !" button fit in one screen: the poster shrinks to the height left once those parts are counted. The message, which follows the coupon when there is a poster, may need a scroll.
3. The venue is a link with a map-pin icon. It opens a Google Maps search for the venue text (`https://www.google.com/maps/search/?api=1&query=<venue>`).
4. The concert message shows right under the venue when a member set one. One exception, on a phone when the concert has a poster: the message moves after the prize coupon, so the prize stays on screen.
5. When a member set a prize, a yellow coupon below a dashed line shows the prize's icon and label, for example a beer and "3 bières à gagner". Without a prize there is no coupon.
6. "Je serai là !" opens a bottom sheet with a first name and an email field and a "Valider" button. While the request runs, pragma's opening screen shows "On s'accorde…". It leaves with its usual exit animation, or at once under reduced motion.
7. One mailbox signs up once per concert. The check runs on a canonical email that `validator`'s `normalizeEmail` computes, plus a `+tag` dropped on every domain. A second sign-up of the same mailbox is refused with "Cet email est déjà inscrit à ce concert". A throwaway mailbox that `mailchecker` knows is refused with its own message ([ADR-2026-11-26T0937](../../../../adr/2026-11-26T0937-email-dedup-libraries-for-concert-registration.md)).
8. After signing up, a second bottom sheet reads "Tu es inscrit·e, <first name> !" and asks two optional questions: "Tu viens soutenir qui dans le groupe ?" (one band member as a chip with the member's colour mark, or none) and "Un morceau que tu rêves de nous entendre jouer ?" (one pick from a Deezer search whose placeholder reads "Cherche un morceau, un artiste…"). "Passer" skips both, "Envoyer" sends them. Only the browser that signed up can send these answers, through an edit token.
9. Once signed up, the button area reads "Inscrit·e" and, beside it, "Un·e ami·e" reopens the sign-up sheet for someone else. The browser remembers the sign-up per concert, so a returning visitor sees "Inscrit·e".
10. A wished song resolves onto the catalogue song linked to that Deezer track. Otherwise it creates a song with status `idea`. The catalogue gains a "Proposées par les fans" filter listing every wished song.
11. On a computer, the ticket is horizontal. The poster, or the dark date panel when there is none, is on the left. The right side holds the date, the hour, the venue, the message and the button, with the coupon at its bottom.
12. A member, on a concert's "Page publique" tab in the ERP:
    - replaces or removes the poster, sent as a PDF, JPEG, PNG or WebP of 10 MB at most. A PDF's first page is drawn to a PNG in the browser and the white margins around it are trimmed before the upload, so the operator's poster PDF (a portrait poster centred on a white landscape page) shows as the poster alone;
    - sets or clears the prize label, and picks its icon among beer (the default), gift, ticket and t-shirt (Lucide icons);
    - sets or clears the public message;
    - lists the registrations, each with its first name, its email, who it comes for and its wished song;
    - presses "Tirer au sort 3 gagnants", which picks three registrations at random and saves them as winners (`../../giveaway-winners/spec/spec.md`);
    - removes a registration with "Retirer" after confirming it. The registration leaves the list, the draw and the winners already drawn at once. Its wished song stays in the catalogue, and leaves the "Proposées par les fans" filter unless another registration still wishes it.
13. A fan whose registration a member removed sees "Je serai là !" again on their next visit, and can sign up again with the same email. The browser checks the registration it remembers once per visit, with its edit token, and forgets it when the server no longer has it.
14. The ERP home moves from `/` to `/app`. Every link and redirect to it follows, and the installed app opens on `/app`. Every other ERP route keeps its path. The installed app that opens on `/`, as one installed before the move can, goes straight to `/app`. A browser tab on `/` keeps the concert page.
15. On a concert's "Détails" tab, the "Amis par membre" card compares the registrations with the friends the band expects. The count each member types in the edit form, still labelled "Nombre d'amis attendus", is the expected count. Every row shares one scale, whose maximum is the largest of every member's registrations, every member's expected count and the no-preference count. With all of them at 0, every bar is empty. A member's row shows a dashed outline in the member's colour as wide as the expected count, behind a solid bar in that colour as wide as the registrations that chose the member in "Tu viens soutenir qui dans le groupe ?". The number on the right reads "<registrations> / <expected>", the registrations in bold. After a dashed divider, a "Sans préf." row shows a neutral solid bar and the count of registrations that chose nobody, or a member no longer in the band. A legend under the rows names the solid swatch "inscrits" and the dashed one "attendus". The header reads "<all registrations> inscrits · <all expected> attendus". The venue line reads all registrations over the capacity. The subtitle under the concert title keeps the expected count.

## Rules

- Emails are personal data. Previews never clone `concert_registration`, and the production read-only reader cannot read it.
- No IP or device address is stored to detect duplicates: people at one venue share an IP.
- Deleting a concert deletes its registrations.
- The public API exposes only a member's id, first name and colour.
- The public list of upcoming concerts carries no registration count. Only signed-in members see how many people signed up.
- Every public write is rate limited.
- Every visible string goes through `en.json` and `fr.json`. Every page works at 375 px.
- The validated mockups are the reference for layout and copy.
