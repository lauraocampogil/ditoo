import type { Lang } from './game/types';

export type Section = { h: string; p: string[] };
export type LegalDoc = { title: string; eyebrow: string; updated: string; sections: Section[] };

const CONTACT = 'hello@playditoo.com';
const UPDATED = { es: 'Última actualización: 17 de diciembre de 2026', fr: 'Dernière mise à jour : 17 décembre 2026', en: 'Last updated: 17 December 2026' };

export const PRIVACY: Record<Lang, LegalDoc> = {
	es: {
		eyebrow: 'TUS DATOS',
		title: 'Privacidad',
		updated: UPDATED.es,
		sections: [
			{ h: 'Quién es responsable', p: [`Ditoo es un juego creado por Unix Creative Studio (Laura Ocampo), en Bruselas, Bélgica. Para cualquier pregunta sobre tus datos escribe a ${CONTACT}.`] },
			{ h: 'Jugar sin cuenta', p: ['Puedes jugar sin registrarte. Tu progreso (racha, puntuaciones, ajustes, idioma y tu nombre en el modo en grupo) se guarda solo en tu dispositivo, en el almacenamiento del navegador. No sale de tu dispositivo salvo lo que se indica abajo.', 'Las palabras que respondes se cuentan de forma anónima (sin nombre ni cuenta) para calcular qué respuestas son comunes o raras.'] },
			{ h: 'Si inicias sesión con Google', p: ['Recibimos tu nombre, tu email y tu foto de perfil de Google. Guardamos tus partidas (día, puntos, respuestas), tu compañero elegido y tu código de amigo, para que tu historial esté en todos tus dispositivos y para la clasificación de amigos.', 'Tus amigos solo ven tu nombre, tu compañero y tus puntos.'] },
			{ h: 'Comprobación de respuestas', p: ['Si escribes una palabra que no está en nuestras listas, enviamos la pregunta y esa palabra (nada más) a un servicio de IA (Anthropic) para comprobar si es correcta. El veredicto se guarda sin datos personales.'] },
			{ h: 'Partida en grupo', p: ['En el modo en grupo, el nombre que eliges y tus respuestas se envían en tiempo real a los demás jugadores de la sala. No se guardan después de la partida.'] },
			{ h: 'Cookies', p: ['Ditoo no usa cookies de seguimiento propias. Solo usa el almacenamiento del navegador necesario para que el juego funcione y, si inicias sesión, para mantener tu sesión. Si no tienes Ditoo+, Ditoo muestra anuncios de Google AdSense. En la UE, Google te pregunta antes si aceptas cookies de publicidad personalizada; si no, los anuncios no son personalizados. Ditoo+ quita todos los anuncios.'] },
			{ h: 'Estadísticas', p: ['Usamos PostHog (servidores en la UE) para contar de forma anónima cómo se juega: partidas empezadas y terminadas, respuestas, compartidos y visitas a Ditoo+. No guarda cookies ni nada en tu dispositivo, no registra tu dirección IP y nunca recibe tu email. Lo usamos solo para mejorar el juego.'] },
			{ h: 'Con quién trabajamos', p: ['Supabase (base de datos e inicio de sesión, servidores en Irlanda, UE), Cloudflare (alojamiento de la web), Google (inicio de sesión), Anthropic (comprobación de palabras), PostHog (estadísticas anónimas, UE), Google AdSense (anuncios) y Stripe (pagos de Ditoo+; nosotros nunca vemos los datos de tu tarjeta). Solo reciben lo necesario para prestar su servicio.'] },
			{ h: 'Base legal y conservación', p: ['Tratamos tus datos para darte el servicio que pides (el juego y tu cuenta). Guardamos los datos de tu cuenta mientras la tengas. Puedes pedir que la borremos cuando quieras.'] },
			{ h: 'Tus derechos', p: [`Puedes pedir acceso, corrección, borrado o una copia de tus datos, u oponerte a su uso, escribiendo a ${CONTACT}. También puedes reclamar ante la Autoridad de Protección de Datos de Bélgica (autoriteprotectiondonnees.be).`] }
		]
	},
	fr: {
		eyebrow: 'TES DONNÉES',
		title: 'Confidentialité',
		updated: UPDATED.fr,
		sections: [
			{ h: 'Qui est responsable', p: [`Ditoo est un jeu créé par Unix Creative Studio (Laura Ocampo), à Bruxelles, Belgique. Pour toute question sur tes données, écris à ${CONTACT}.`] },
			{ h: 'Jouer sans compte', p: ['Tu peux jouer sans t’inscrire. Ta progression (série, scores, réglages, langue et ton nom en mode groupe) est gardée uniquement sur ton appareil, dans le stockage du navigateur. Elle ne quitte pas ton appareil, sauf ce qui est indiqué plus bas.', 'Les mots que tu réponds sont comptés de façon anonyme (sans nom ni compte) pour savoir quelles réponses sont courantes ou rares.'] },
			{ h: 'Si tu te connectes avec Google', p: ['Nous recevons ton nom, ton e-mail et ta photo de profil Google. Nous gardons tes parties (jour, points, réponses), ton compagnon choisi et ton code ami, pour que ton historique soit sur tous tes appareils et pour le classement entre amis.', 'Tes amis voient seulement ton nom, ton compagnon et tes points.'] },
			{ h: 'Vérification des réponses', p: ['Si tu écris un mot absent de nos listes, nous envoyons la question et ce mot (rien d’autre) à un service d’IA (Anthropic) pour vérifier s’il est correct. Le verdict est gardé sans données personnelles.'] },
			{ h: 'Partie en groupe', p: ['En mode groupe, le nom que tu choisis et tes réponses sont envoyés en direct aux autres joueurs du salon. Ils ne sont pas gardés après la partie.'] },
			{ h: 'Cookies', p: ['Ditoo n’utilise pas ses propres cookies de suivi. Seul le stockage du navigateur nécessaire au jeu est utilisé et, si tu te connectes, pour garder ta session. Sans Ditoo+, Ditoo affiche des annonces Google AdSense. Dans l’UE, Google te demande d’abord si tu acceptes les cookies de publicité personnalisée ; sinon, les annonces ne sont pas personnalisées. Ditoo+ retire toutes les annonces.'] },
			{ h: 'Statistiques', p: ['Nous utilisons PostHog (serveurs dans l’UE) pour compter de façon anonyme comment on joue : parties commencées et terminées, réponses, partages et visites de Ditoo+. Il ne dépose aucun cookie ni rien sur ton appareil, n’enregistre pas ton adresse IP et ne reçoit jamais ton e-mail. Nous l’utilisons uniquement pour améliorer le jeu.'] },
			{ h: 'Nos prestataires', p: ['Supabase (base de données et connexion, serveurs en Irlande, UE), Cloudflare (hébergement du site), Google (connexion), Anthropic (vérification des mots), PostHog (statistiques anonymes, UE), Google AdSense (publicité) et Stripe (paiements Ditoo+ ; nous ne voyons jamais les données de ta carte). Ils reçoivent uniquement ce qui est nécessaire à leur service.'] },
			{ h: 'Base légale et conservation', p: ['Nous traitons tes données pour te fournir le service demandé (le jeu et ton compte). Les données de ton compte sont gardées tant que tu l’as. Tu peux demander sa suppression à tout moment.'] },
			{ h: 'Tes droits', p: [`Tu peux demander l’accès, la correction, la suppression ou une copie de tes données, ou t’opposer à leur usage, en écrivant à ${CONTACT}. Tu peux aussi porter plainte auprès de l’Autorité de protection des données (autoriteprotectiondonnees.be).`] }
		]
	},
	en: {
		eyebrow: 'YOUR DATA',
		title: 'Privacy',
		updated: UPDATED.en,
		sections: [
			{ h: 'Who is responsible', p: [`Ditoo is a game made by Unix Creative Studio (Laura Ocampo) in Brussels, Belgium. For any question about your data, write to ${CONTACT}.`] },
			{ h: 'Playing without an account', p: ['You can play without signing up. Your progress (streak, scores, settings, language and your name in group mode) is kept only on your device, in the browser’s storage. It does not leave your device except as described below.', 'The words you answer are counted anonymously (no name, no account) to work out which answers are common or rare.'] },
			{ h: 'If you sign in with Google', p: ['We receive your name, email and profile picture from Google. We keep your games (day, points, answers), your chosen buddy and your friend code, so your history follows you on every device and for the friends leaderboard.', 'Your friends only see your name, your buddy and your points.'] },
			{ h: 'Answer checks', p: ['If you type a word that is not in our lists, we send the prompt and that word (nothing else) to an AI service (Anthropic) to check whether it is correct. The verdict is kept without any personal data.'] },
			{ h: 'Group games', p: ['In group mode, the name you choose and your answers are sent live to the other players in the room. They are not kept after the game.'] },
			{ h: 'Cookies', p: ['Ditoo sets no tracking cookies of its own. It only uses the browser storage the game needs and, if you sign in, to keep you signed in. Without Ditoo+, Ditoo shows Google AdSense ads. In the EU, Google first asks whether you accept personalised advertising cookies; if not, ads are not personalised. Ditoo+ removes all ads.'] },
			{ h: 'Statistics', p: ['We use PostHog (servers in the EU) to count anonymously how the game is played: games started and finished, answers, shares and visits to Ditoo+. It stores no cookies or anything on your device, does not record your IP address and never receives your email. We use it only to improve the game.'] },
			{ h: 'Who we work with', p: ['Supabase (database and sign-in, servers in Ireland, EU), Cloudflare (website hosting), Google (sign-in), Anthropic (word checks), PostHog (anonymous statistics, EU), Google AdSense (ads) and Stripe (Ditoo+ payments; we never see your card details). They only receive what they need to provide their service.'] },
			{ h: 'Legal basis and retention', p: ['We process your data to give you the service you ask for (the game and your account). Account data is kept for as long as you have the account. You can ask us to delete it at any time.'] },
			{ h: 'Your rights', p: [`You can ask for access, correction, deletion or a copy of your data, or object to its use, by writing to ${CONTACT}. You can also complain to the Belgian Data Protection Authority (dataprotectionauthority.be).`] }
		]
	}
};

export const TERMS: Record<Lang, LegalDoc> = {
	es: {
		eyebrow: 'LAS REGLAS',
		title: 'Condiciones de uso',
		updated: UPDATED.es,
		sections: [
			{ h: 'El juego', p: ['Ditoo es un juego gratuito de palabras de Unix Creative Studio (Bruselas, Bélgica). Al jugar aceptas estas condiciones.'] },
			{ h: 'Juega limpio', p: ['No uses programas automáticos, no intentes engañar a las clasificaciones y no escribas nombres ni respuestas ofensivas en el modo en grupo. Podemos borrar cuentas o resultados que no respeten esto.'] },
			{ h: 'Ditoo+', p: ['Ditoo+ es una compra digital de pago único (5 €, IVA incluido) que se activa al instante en tu cuenta. Al comprarlo aceptas que el acceso empiece en ese momento, por lo que pierdes el derecho de desistimiento de 14 días para contenido digital. Si algo no funciona, escríbenos y lo arreglamos o te devolvemos el dinero.'] },
			{ h: 'Puntuaciones', p: ['Los porcentajes y puntos son estimaciones para jugar y pueden cambiar. Ditoo puede cambiar, pausar o terminar en cualquier momento.'] },
			{ h: 'Contenido', p: ['El diseño, los textos y las preguntas de Ditoo son de Unix Creative Studio. Puedes compartir tus resultados libremente.'] },
			{ h: 'Responsabilidad', p: ['Ditoo se ofrece tal cual, sin garantías. Se aplica la ley belga.'] },
			{ h: 'Contacto', p: [`${CONTACT}`] }
		]
	},
	fr: {
		eyebrow: 'LES RÈGLES',
		title: 'Conditions d’utilisation',
		updated: UPDATED.fr,
		sections: [
			{ h: 'Le jeu', p: ['Ditoo est un jeu de mots gratuit d’Unix Creative Studio (Bruxelles, Belgique). En jouant, tu acceptes ces conditions.'] },
			{ h: 'Joue fair-play', p: ['N’utilise pas de programmes automatiques, n’essaie pas de tricher dans les classements et n’écris pas de noms ou de réponses offensants en mode groupe. Nous pouvons supprimer les comptes ou résultats qui ne respectent pas cela.'] },
			{ h: 'Ditoo+', p: ['Ditoo+ est un achat numérique unique (5 €, TVA incluse) activé immédiatement sur ton compte. En l’achetant, tu acceptes que l’accès commence tout de suite et tu renonces donc au droit de rétractation de 14 jours pour les contenus numériques. Si quelque chose ne marche pas, écris-nous : nous réglons le problème ou te remboursons.'] },
			{ h: 'Scores', p: ['Les pourcentages et les points sont des estimations pour le jeu et peuvent changer. Ditoo peut changer, faire une pause ou s’arrêter à tout moment.'] },
			{ h: 'Contenu', p: ['Le design, les textes et les questions de Ditoo appartiennent à Unix Creative Studio. Tu peux partager tes résultats librement.'] },
			{ h: 'Responsabilité', p: ['Ditoo est fourni tel quel, sans garantie. Le droit belge s’applique.'] },
			{ h: 'Contact', p: [`${CONTACT}`] }
		]
	},
	en: {
		eyebrow: 'THE RULES',
		title: 'Terms of use',
		updated: UPDATED.en,
		sections: [
			{ h: 'The game', p: ['Ditoo is a free word game by Unix Creative Studio (Brussels, Belgium). By playing, you accept these terms.'] },
			{ h: 'Play fair', p: ['Don’t use bots, don’t try to cheat the leaderboards, and don’t use offensive names or answers in group mode. We may remove accounts or results that break these rules.'] },
			{ h: 'Ditoo+', p: ['Ditoo+ is a one-time digital purchase (€5, VAT included) that switches on instantly on your account. By buying it, you agree that access starts right away, so you lose the 14-day right of withdrawal for digital content. If something doesn’t work, write to us and we will fix it or refund you.'] },
			{ h: 'Scores', p: ['Percentages and points are estimates for the game and may change. Ditoo may change, pause or end at any time.'] },
			{ h: 'Content', p: ['Ditoo’s design, texts and prompts belong to Unix Creative Studio. You are free to share your results.'] },
			{ h: 'Liability', p: ['Ditoo is provided as is, without warranties. Belgian law applies.'] },
			{ h: 'Contact', p: [`${CONTACT}`] }
		]
	}
};

export const NOTICE: Record<Lang, { text: string; more: string; ok: string; privacy: string; terms: string; by: string }> = {
	es: { text: 'Ditoo guarda tu partida en este dispositivo. Los anuncios de Google te piden permiso aparte; con Ditoo+ no hay anuncios.', more: 'Privacidad', ok: 'Vale', privacy: 'Privacidad', terms: 'Condiciones', by: 'Ditoo es una creación de Unix Creative Studio.' },
	fr: { text: 'Ditoo garde ta partie sur cet appareil. Les annonces Google te demandent ton accord à part ; avec Ditoo+, pas d’annonces.', more: 'Confidentialité', ok: 'OK', privacy: 'Confidentialité', terms: 'Conditions', by: 'Ditoo est une création d’Unix Creative Studio.' },
	en: { text: 'Ditoo keeps your game on this device. Google ads ask for your consent separately; Ditoo+ has no ads.', more: 'Privacy', ok: 'OK', privacy: 'Privacy', terms: 'Terms', by: 'Ditoo is made by Unix Creative Studio.' }
};
