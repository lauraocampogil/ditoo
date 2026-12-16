// Themed packs: 7 prompts each, solo rules (the rarer the correct answer, the higher).
// One answer list serves the three languages: "es/fr/en:percent|alias;alias".
// When a name is the same in every language it is written once.
import type { Answer, Lang, Prompt } from '../game/types';

export interface PackDef {
	id: string;
	name: Record<Lang, string>;
	blurb: Record<Lang, string>;
	color: string;
	prompts: { text: Record<Lang, string>; ban?: string[]; a: string }[];
}

const L: Lang[] = ['es', 'fr', 'en'];

function parsePack(a: string, lang: Lang): Answer[] {
	const li = L.indexOf(lang);
	return a
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean)
		.map((item) => {
			const [main, alias] = item.split('|');
			const i = main.lastIndexOf(':');
			const names = (i > 0 ? main.slice(0, i) : main).split('/').map((x) => x.trim()).filter(Boolean);
			const p = i > 0 ? Number(main.slice(i + 1)) : 0.05;
			const w = names[li] ?? names[0];
			const alt = [...names.filter((n) => n !== w), ...(alias ? alias.split(';').map((x) => x.trim()) : [])].filter(Boolean);
			return { w, p, ...(alt.length ? { alt } : {}) };
		})
		.sort((x, y) => y.p - x.p);
}

export function packPrompts(pack: PackDef, lang: Lang): Prompt[] {
	return pack.prompts.map((pr, k) => ({
		id: `pack-${pack.id}-${k + 1}`,
		type: 'eclipse',
		text: pr.text[lang],
		ban: pr.ban,
		answers: parsePack(pr.a, lang)
	}));
}

export const PACKS: PackDef[] = [
	{
		id: 'cine',
		name: { es: 'Cine', fr: 'Cinéma', en: 'At the movies' },
		blurb: { es: 'Pixar, villanos, Star Wars y directores.', fr: 'Pixar, méchants, Star Wars et réalisateurs.', en: 'Pixar, villains, Star Wars and directors.' },
		color: '#f4b6c2',
		prompts: [
			{
				text: { es: 'Di una película de Pixar', fr: 'Dis un film Pixar', en: 'Name a Pixar movie' },
				ban: ['pixar'],
				a: 'Toy Story:30, Buscando a Nemo/Le Monde de Nemo/Finding Nemo:14|nemo, Up/Là-haut/Up:10, Coco:9, Los Increíbles/Les Indestructibles/The Incredibles:7|los increibles, Monstruos S.A./Monstres et Cie/Monsters Inc:6|monstruos sa;monsters inc, Cars:5, Ratatouille:4, Wall-E:3|walle;wall e, Del revés/Vice-versa/Inside Out:3|intensamente;inside out, Bichos/1001 pattes/A Bug’s Life:1.5|a bugs life, Brave/Rebelle/Brave:1.5|indomable, Soul:1, Luca:1, Elemental/Élémentaire/Elemental:0.6, Red/Alerte rouge/Turning Red:0.4, Onward/En avant/Onward:0.3, Lightyear/Buzz l’Éclair/Lightyear:0.3, El viaje de Arlo/Le Voyage d’Arlo/The Good Dinosaur:0.2|arlo, Monstruos University/Monstres Academy/Monsters University:0.3, Elio:0.1'
			},
			{
				text: { es: 'Di un villano de Disney', fr: 'Dis un méchant de Disney', en: 'Name a Disney villain' },
				ban: ['villano', 'méchant', 'villain', 'disney'],
				a: 'Úrsula/Ursula/Ursula:16, Scar:15, Maléfica/Maléfique/Maleficent:12, Jafar:10, Cruella:9|cruella de vil;cruella d’enfer, Capitán Garfio/Capitaine Crochet/Captain Hook:6|garfio;crochet;hook, Hades:5, Gastón/Gaston/Gaston:4, Reina de Corazones/Reine de cœur/Queen of Hearts:3, Madrastra/Belle-mère/Stepmother:3|lady tremaine, Reina Malvada/Reine-sorcière/Evil Queen:3|bruja, Yzma:2, Frollo:1.5, Madre Gothel/Mère Gothel/Mother Gothel:1.5|gothel, Shere Khan:1.2, Hans:1|príncipe hans, Shan Yu:0.4, Dr. Facilier/Docteur Facilier/Dr. Facilier:0.4|facilier, Morgana:0.3, Pete/Pat Hibulaire/Pete:0.3|pedro el malo, Rattigan/Ratigan/Ratigan:0.2|ratigan, Clayton:0.2, Ratcliffe:0.2, Lotso:0.2, Edgar:0.1, Madame Medusa/Madame Médusa/Madame Medusa:0.1|medusa, Rey del Mal/Seigneur des Ténèbres/Horned King:0.05, Kaa:0.3, Randall:0.1, Sid:0.1'
			},
			{
				text: { es: 'Di un superhéroe de Marvel', fr: 'Dis un super-héros Marvel', en: 'Name a Marvel superhero' },
				ban: ['marvel', 'superhéroe', 'super-héros', 'superhero'],
				a: 'Spider-Man:22|spiderman;hombre araña, Iron Man:18|ironman, Capitán América/Captain America/Captain America:12|capitan america, Thor:9, Hulk:8, Viuda Negra/Black Widow/Black Widow:5, Black Panther:4|pantera negra, Doctor Strange:3, Lobezno/Wolverine/Wolverine:3, Deadpool:3, Ant-Man:2|antman;hombre hormiga, Capitana Marvel/Captain Marvel/Captain Marvel:1.5, Hawkeye/Œil-de-Faucon/Hawkeye:1.2|ojo de halcón, Bruja Escarlata/Sorcière rouge/Scarlet Witch:1|wanda, Visión/Vision/Vision:0.6, Groot:0.8, Rocket:0.5, Star-Lord:0.6|starlord, Gamora:0.4, Drax:0.2, Daredevil:0.6, Falcon:0.4|halcón, Estela Plateada/Surfer d’argent/Silver Surfer:0.3, Cíclope/Cyclope/Cyclops:0.3, Tormenta/Tornade/Storm:0.3, Shang-Chi:0.2, Moon Knight:0.2|caballero luna, Ms. Marvel:0.1, Namor:0.1, Blade:0.2, Quicksilver:0.2|mercurio, Elektra:0.1, Mantis:0.1, Nick Fury:0.3, Jean Grey:0.2, Gambito/Gambit/Gambit:0.1, Bestia/Le Fauve/Beast:0.1, Mística/Mystique/Mystique:0.1, Nova:0.05, She-Hulk:0.1, War Machine:0.1|máquina de guerra, Winter Soldier/Soldat de l’Hiver/Winter Soldier:0.2|soldado de invierno;bucky'
			},
			{
				text: { es: 'Di una película de terror', fr: 'Dis un film d’horreur', en: 'Name a horror movie' },
				ban: ['terror', 'horreur', 'horror', 'película', 'film', 'movie'],
				a: 'El exorcista/L’Exorciste/The Exorcist:14, It/Ça/It:12|eso, Scream:9|grita, El resplandor/Shining/The Shining:8, Annabelle:7, Expediente Warren/Conjuring/The Conjuring:6|el conjuro;conjuring, Halloween:5, Viernes 13/Vendredi 13/Friday the 13th:4, Saw:4|juego macabro, Pesadilla en Elm Street/Les Griffes de la nuit/A Nightmare on Elm Street:3|freddy, Psicosis/Psychose/Psycho:3, La matanza de Texas/Massacre à la tronçonneuse/The Texas Chain Saw Massacre:2, Paranormal Activity:2, Insidious:2, Chucky:2|muñeco diabólico, Déjame salir/Get Out/Get Out:1, Hereditary/Hérédité/Hereditary:1, El orfanato/L’Orphelinat/The Orphanage:1, REC:1, La monja/La Nonne/The Nun:1, El Aro/Le Cercle/The Ring:1, Alien:0.8, Midsommar:0.6, Poltergeist:0.6, Carrie:0.6, Smile:0.5|sonríe, Los otros/Les Autres/The Others:0.5, Babadook:0.4, Verónica/Verónica/Veronica:0.4, It Follows:0.3, La semilla del diablo/Rosemary’s Baby/Rosemary’s Baby:0.3, Nosferatu:0.3, Suspiria:0.2, Martyrs:0.1, Grave/Grave/Raw:0.1, La Bruja/The Witch/The Witch:0.2, Destino final/Destination finale/Final Destination:0.4, Silent Hill:0.2, Drácula/Dracula/Dracula:0.3'
			},
			{
				text: { es: 'Di un personaje de Star Wars', fr: 'Dis un personnage de Star Wars', en: 'Name a Star Wars character' },
				ban: ['star wars'],
				a: 'Darth Vader/Dark Vador/Darth Vader:28|vader;vador, Luke Skywalker:14|luke, Yoda:12, Han Solo:8|han, Leia:7|princesa leia, Chewbacca:6|chewie, R2-D2:5|r2d2, C-3PO:4|c3po, Obi-Wan Kenobi:4|obi wan;obi-wan, Anakin:2, Boba Fett:2, Palpatine:1.5|emperador;empereur, Kylo Ren:1.5, Rey:1, Grogu:1|baby yoda, Mando:0.8|mandalorian;din djarin, Jar Jar Binks:0.7|jar jar, Darth Maul/Dark Maul/Darth Maul:0.7|maul, BB-8:0.5|bb8, Padmé:0.5|padme, Lando:0.4, Ahsoka:0.4, Jabba:0.4, Mace Windu:0.3, Qui-Gon Jinn:0.2|qui gon, Conde Dooku/Comte Dooku/Count Dooku:0.2|dooku, General Grievous/Général Grievous/General Grievous:0.2|grievous, Finn:0.2, Poe Dameron:0.1|poe, Wicket:0.05|ewok, Greedo:0.05, Thrawn:0.05, Cassian Andor:0.05|cassian;andor, Jyn Erso:0.05|jyn, K-2SO:0.03, Wedge:0.03, Lando Calrissian:0.1'
			},
			{
				text: { es: 'Di una película de Disney', fr: 'Dis un film d’animation Disney', en: 'Name a Disney animated movie' },
				ban: ['disney', 'película', 'film', 'movie'],
				a: 'El Rey León/Le Roi lion/The Lion King:22, Frozen/La Reine des neiges/Frozen:14, La Sirenita/La Petite Sirène/The Little Mermaid:8, Aladdin:8, La Bella y la Bestia/La Belle et la Bête/Beauty and the Beast:7, Blancanieves/Blanche-Neige/Snow White:6, Cenicienta/Cendrillon/Cinderella:5, Enredados/Raiponce/Tangled:4|rapunzel, Vaiana/Vaiana/Moana:4|moana, Mulán/Mulan/Mulan:3|mulan, Bambi:3, Dumbo:2, Pinocho/Pinocchio/Pinocchio:2, Peter Pan:2, El libro de la selva/Le Livre de la jungle/The Jungle Book:2, Pocahontas:1.5, Hércules/Hercule/Hercules:1.5, Tarzán/Tarzan/Tarzan:1.5, Zootrópolis/Zootopie/Zootopia:1.5|zootopia, Encanto:1.5, Lilo y Stitch/Lilo et Stitch/Lilo & Stitch:1.5|stitch, Big Hero 6/Les Nouveaux Héros/Big Hero 6:1, La Bella Durmiente/La Belle au bois dormant/Sleeping Beauty:1, 101 dálmatas/Les 101 Dalmatiens/101 Dalmatians:1, Robin Hood/Robin des Bois/Robin Hood:0.6, Los Aristogatos/Les Aristochats/The Aristocats:0.6, El jorobado de Notre Dame/Le Bossu de Notre-Dame/The Hunchback of Notre Dame:0.6, Tiana y el sapo/La Princesse et la Grenouille/The Princess and the Frog:0.5|tiana, ¡Rompe Ralph!/Les Mondes de Ralph/Wreck-It Ralph:0.5|ralph, El emperador y sus locuras/Kuzco l’empereur mégalo/The Emperor’s New Groove:0.4|kuzco, Fantasía/Fantasia/Fantasia:0.3, Raya y el último dragón/Raya et le Dernier Dragon/Raya and the Last Dragon:0.3|raya, Bolt:0.3, Wish:0.2, Atlantis:0.2, Hermano oso/Frère des ours/Brother Bear:0.2, Tod y Toby/Rox et Rouky/The Fox and the Hound:0.2, Merlín el encantador/Merlin l’enchanteur/The Sword in the Stone:0.2, El planeta del tesoro/La Planète au trésor/Treasure Planet:0.1, Los rescatadores/Les Aventures de Bernard et Bianca/The Rescuers:0.1, Chicken Little:0.1, Oliver y su pandilla/Oliver et Compagnie/Oliver & Company:0.05, Basil el ratón superdetective/Basil détective privé/The Great Mouse Detective:0.05, Dinosaurio/Dinosaure/Dinosaur:0.05, Strange World/Avalonia/Strange World:0.03'
			},
			{
				text: { es: 'Di un director o directora de cine', fr: 'Dis un réalisateur ou une réalisatrice', en: 'Name a film director' },
				ban: ['director', 'directora', 'réalisateur', 'réalisatrice'],
				a: 'Steven Spielberg:20|spielberg, Quentin Tarantino:14|tarantino, Christopher Nolan:12|nolan, Martin Scorsese:7|scorsese, Pedro Almodóvar:7|almodovar;almodóvar, Tim Burton:5|burton, Alfred Hitchcock:4|hitchcock, Stanley Kubrick:4|kubrick, James Cameron:3|cameron, Guillermo del Toro:3|del toro, George Lucas:2|lucas, Francis Ford Coppola:2|coppola, Woody Allen:1.5, Ridley Scott:1.5, Luc Besson:1|besson, Peter Jackson:1, Denis Villeneuve:1|villeneuve, Wes Anderson:1, David Fincher:1|fincher, Clint Eastwood:0.5|eastwood, Hayao Miyazaki:0.6|miyazaki, Greta Gerwig:0.6|gerwig, Alejandro Amenábar:0.8|amenabar;amenábar, J. A. Bayona:0.5|bayona, Luis Buñuel:0.5|buñuel, Jean-Luc Godard:0.4|godard, François Truffaut:0.3|truffaut, Agnès Varda:0.1|varda, Sofia Coppola:0.4, David Lynch:0.4|lynch, Alfonso Cuarón:0.4|cuaron;cuarón, Alejandro González Iñárritu:0.4|iñárritu;inarritu, Bong Joon-ho:0.4, Akira Kurosawa:0.3|kurosawa, Federico Fellini:0.3|fellini, Ingmar Bergman:0.2|bergman, Jacques Audiard:0.1|audiard, Céline Sciamma:0.05|sciamma, Les frères Dardenne/Les frères Dardenne/The Dardenne brothers:0.05|dardenne;hermanos dardenne, Jordan Peele:0.2, Spike Lee:0.2, Kathryn Bigelow:0.1, Ari Aster:0.1, Paul Thomas Anderson:0.1, Andréi Tarkovski/Andreï Tarkovski/Andrei Tarkovsky:0.1|tarkovski;tarkovsky, Isabel Coixet:0.1|coixet, Carlos Saura:0.1|saura, Rodrigo Sorogoyen:0.05|sorogoyen, Chloé Zhao:0.05, Xavier Dolan:0.05|dolan, Jacques Tati:0.05|tati, Sergio Leone:0.2|leone'
			}
		]
	},
	{
		id: 'deportes',
		name: { es: 'Deportes', fr: 'Sports', en: 'Sports' },
		blurb: { es: 'Fútbol, tenis, Fórmula 1 y atletismo.', fr: 'Football, tennis, Formule 1 et athlétisme.', en: 'Football, tennis, Formula 1 and athletics.' },
		color: '#8fc1e8',
		prompts: [
			{
				text: { es: 'Di un deporte olímpico', fr: 'Dis un sport olympique', en: 'Name an Olympic sport' },
				ban: ['deporte', 'sport', 'olímpico', 'olympique', 'olympic'],
				a: 'fútbol/football/football:18|futbol;soccer, baloncesto/basket-ball/basketball:12|basket;básquet, natación/natation/swimming:10, atletismo/athlétisme/athletics:8, tenis/tennis/tennis:7, gimnasia/gymnastique/gymnastics:6, voleibol/volley-ball/volleyball:4|voley;volley, ciclismo/cyclisme/cycling:4, boxeo/boxe/boxing:3, judo:2, esgrima/escrime/fencing:2, balonmano/handball/handball:2, remo/aviron/rowing:1.5, tiro con arco/tir à l’arc/archery:1.5, hockey:1.5, waterpolo/water-polo/water polo:1, halterofilia/haltérophilie/weightlifting:1, lucha/lutte/wrestling:1, taekwondo:1, golf:1, rugby:1, piragüismo/canoë-kayak/canoeing:0.6|canoa;kayak, vela/voile/sailing:0.6, triatlón/triathlon/triathlon:0.6, hípica/équitation/equestrian:0.6|equitación, saltos/plongeon/diving:0.5, surf:0.5, skate/skateboard/skateboarding:0.5, escalada/escalade/climbing:0.4, bádminton/badminton/badminton:0.5, tenis de mesa/tennis de table/table tennis:0.5|ping pong, pentatlón moderno/pentathlon moderne/modern pentathlon:0.1, tiro/tir/shooting:0.2, breaking:0.1|breakdance, natación artística/natation artistique/artistic swimming:0.1|natación sincronizada, BMX:0.1, esquí/ski/skiing:0.8, patinaje/patinage/skating:0.6, curling:0.2, biatlón/biathlon/biathlon:0.1, bobsleigh:0.1|bobsled, luge:0.05, snowboard:0.3, hockey sobre hielo/hockey sur glace/ice hockey:0.2'
			},
			{
				text: { es: 'Di un futbolista', fr: 'Dis un footballeur ou une footballeuse', en: 'Name a football player' },
				ban: ['futbolista', 'footballeur', 'footballeuse'],
				a: 'Messi:30, Cristiano Ronaldo:22|ronaldo;cr7;cristiano, Mbappé:7|mbappe, Neymar:5, Haaland:4, Pelé:3|pele, Maradona:3, Ronaldinho:2, Zidane:2, Vinícius:1.5|vinicius;vini, Lamine Yamal:1.5|yamal, Iniesta:1, Benzema:1, Modrić:1|modric, Lewandowski:1, Xavi:0.8, Salah:0.8, Sergio Ramos:0.8|ramos, Kane:0.6|harry kane, Bellingham:0.6, Griezmann:0.6, Beckham:0.6, Pedri:0.5, De Bruyne:0.5, Casillas:0.5, Thierry Henry:0.5|henry, Lukaku:0.4, Hazard:0.4, Cruyff:0.4, Suárez:0.4|luis suarez, Puyol:0.3, Buffon:0.3, Kaká:0.3|kaka, Ibrahimović:0.3|ibrahimovic;zlatan, Alexia Putellas:0.3|putellas, Aitana Bonmatí:0.3|aitana;bonmati, Kroos:0.3, Beckenbauer:0.2, Neuer:0.2, Pirlo:0.2, Totti:0.2, Maldini:0.2, Courtois:0.2, Rodri:0.2, Müller:0.1|muller, Di Stéfano:0.1|di stefano, Platini:0.05, Marta:0.1, Puskás:0.05|puskas, Eusébio:0.05|eusebio, Megan Rapinoe:0.05|rapinoe, Tessa Wullaert:0.03|wullaert'
			},
			{
				text: { es: 'Di un equipo de fútbol', fr: 'Dis un club de football', en: 'Name a football club' },
				ban: ['equipo', 'club', 'fútbol', 'football'],
				a: 'Real Madrid:24, Barcelona/FC Barcelone/Barcelona:20|barça;barca;fc barcelona, Manchester United:6|man united, Bayern de Múnich/Bayern Munich/Bayern Munich:5|bayern, Liverpool:4, PSG:4|paris saint-germain;paris sg, Atlético de Madrid/Atlético Madrid/Atlético Madrid:4|atletico;atleti, Juventus:3|juve, Chelsea:2, Manchester City:2|man city, Arsenal:2, Milan/AC Milan/AC Milan:2, Inter:1|inter de milán, Boca Juniors:1.5|boca, River Plate:1|river, Sevilla/FC Séville/Sevilla:1, Valencia/Valence CF/Valencia:1, Athletic Club:0.8|athletic de bilbao, Borussia Dortmund:0.8|dortmund, Marsella/Olympique de Marseille/Marseille:0.6|om, Ajax:0.6, Benfica:0.5, Oporto/FC Porto/Porto:0.5|porto, Napoli/Naples/Napoli:0.4|nápoles, Betis:0.4|real betis, Anderlecht:0.3, Lyon/Olympique lyonnais/Lyon:0.3|ol, Roma/AS Rome/Roma:0.3, Flamengo:0.3, Real Sociedad:0.3, Villarreal:0.3, Tottenham:0.3, Inter Miami:0.3, Club Brujas/Club Bruges/Club Brugge:0.2|brujas;bruges, Celtic:0.2, Santos:0.2, Galatasaray:0.2, Standard de Lieja/Standard de Liège/Standard Liège:0.05|standard, Union Saint-Gilloise:0.03|union sg, Al-Nassr:0.1, Lille/LOSC/Lille:0.1|losc, Mónaco/AS Monaco/Monaco:0.2, Newcastle:0.2, Leverkusen:0.2|bayer leverkusen, Celta:0.1|celta de vigo, Osasuna:0.1, Girona:0.1'
			},
			{
				text: { es: 'Di un tenista', fr: 'Dis un joueur ou une joueuse de tennis', en: 'Name a tennis player' },
				ban: ['tenista', 'tennis'],
				a: 'Rafael Nadal:30|nadal;rafa, Roger Federer:20|federer, Novak Djokovic:14|djokovic, Carlos Alcaraz:10|alcaraz, Serena Williams:5|serena, Andy Murray:2|murray, Jannik Sinner:2|sinner, María Sharapova/Maria Sharapova/Maria Sharapova:1|sharapova, Venus Williams:0.8|venus, Pete Sampras:0.6|sampras, Andre Agassi:0.6|agassi, Steffi Graf:0.5|graf, Iga Świątek:0.4|swiatek;iga swiatek, Björn Borg:0.4|borg, Arantxa Sánchez Vicario:0.4|arantxa, Martina Navratilova:0.3|navratilova, John McEnroe:0.3|mcenroe, Aryna Sabalenka:0.3|sabalenka, Naomi Osaka:0.3|osaka, Coco Gauff:0.3|gauff, Garbiñe Muguruza:0.3|muguruza, Juan Martín del Potro:0.3|del potro, Kim Clijsters:0.2|clijsters, Justine Henin:0.2|henin, David Ferrer:0.2|ferrer, Daniil Medvédev/Daniil Medvedev/Daniil Medvedev:0.2|medvedev, Alexander Zverev:0.2|zverev, Conchita Martínez:0.1, Yannick Noah:0.1|noah, Gaël Monfils:0.1|monfils, Stan Wawrinka:0.1|wawrinka, Stefanos Tsitsipas:0.1|tsitsipas, Boris Becker:0.1|becker, Amélie Mauresmo:0.05|mauresmo, Ons Jabeur:0.05|jabeur, Elena Rybakina:0.05|rybakina, Casper Ruud:0.05|ruud, Lleyton Hewitt:0.05|hewitt, Ivan Lendl:0.05|lendl, Mónica Seles/Monica Seles/Monica Seles:0.05|seles, Dominic Thiem:0.05|thiem, Holger Rune:0.03|rune'
			},
			{
				text: { es: 'Di un piloto de Fórmula 1', fr: 'Dis un pilote de Formule 1', en: 'Name a Formula 1 driver' },
				ban: ['piloto', 'pilote', 'driver', 'fórmula 1', 'formule 1', 'formula 1'],
				a: 'Fernando Alonso:22|alonso, Lewis Hamilton:18|hamilton, Max Verstappen:14|verstappen, Michael Schumacher:10|schumacher, Ayrton Senna:7|senna, Carlos Sainz:6|sainz, Charles Leclerc:3|leclerc, Sebastian Vettel:2|vettel, Lando Norris:2|norris, Kimi Räikkönen:1|raikkonen;räikkönen, Niki Lauda:1|lauda, Alain Prost:0.8|prost, Checo Pérez:0.8|sergio perez;checo;perez, Oscar Piastri:0.5|piastri, George Russell:0.5|russell, Nico Rosberg:0.4|rosberg, Juan Manuel Fangio:0.4|fangio, Daniel Ricciardo:0.3|ricciardo, Pierre Gasly:0.2|gasly, Mika Häkkinen:0.2|hakkinen, Franco Colapinto:0.1|colapinto, Esteban Ocon:0.1|ocon, Valtteri Bottas:0.1|bottas, Jenson Button:0.1|button, Kimi Antonelli:0.1|antonelli, Nelson Piquet:0.05|piquet, Nigel Mansell:0.05|mansell, Gilles Villeneuve:0.05|villeneuve, Pedro de la Rosa:0.05|de la rosa, Yuki Tsunoda:0.05|tsunoda, Alex Albon:0.05|albon, Lance Stroll:0.05|stroll, Nico Hülkenberg:0.05|hulkenberg, Jim Clark:0.03, Jackie Stewart:0.03, Romain Grosjean:0.03|grosjean, Mark Webber:0.03|webber, Jaime Alguersuari:0.02|alguersuari, Thierry Boutsen:0.02|boutsen, Jacky Ickx:0.02|ickx'
			},
			{
				text: { es: 'Di una prueba de atletismo', fr: 'Dis une épreuve d’athlétisme', en: 'Name an athletics event' },
				ban: ['atletismo', 'athlétisme', 'athletics', 'prueba', 'épreuve'],
				a: '100 metros/100 mètres/100 metres:28|100m;100 m;100 metros lisos;100 meters, maratón/marathon/marathon:14|maraton, salto de altura/saut en hauteur/high jump:9, salto de longitud/saut en longueur/long jump:8, jabalina/lancer du javelot/javelin:6|lanzamiento de jabalina;javelot;javelin throw, 400 metros/400 mètres/400 metres:4|400m;400 m, salto con pértiga/saut à la perche/pole vault:4|pértiga;perche, relevos/relais/relay:4|4x100;relevo, vallas/haies/hurdles:4|110 metros vallas;110 m haies;100 metros vallas, lanzamiento de peso/lancer du poids/shot put:3|peso;poids, 200 metros/200 mètres/200 metres:3|200m;200 m, lanzamiento de disco/lancer du disque/discus:3|disco;disque, triple salto/triple saut/triple jump:2, 800 metros/800 mètres/800 metres:2|800m;800 m, 1500 metros/1500 mètres/1500 metres:2|1500m;1500 m, lanzamiento de martillo/lancer du marteau/hammer throw:1.5|martillo;marteau, 5000 metros/5000 mètres/5000 metres:1|5000m;5000 m, 10 000 metros/10 000 mètres/10 000 metres:1|10000m;10000 metros, marcha/marche athlétique/race walking:1|marcha atlética, decatlón/décathlon/decathlon:1, heptatlón/heptathlon/heptathlon:0.5, 3000 metros obstáculos/3000 mètres steeple/steeplechase:0.5|obstáculos;steeple, 400 metros vallas/400 mètres haies/400m hurdles:0.4, cross/cross-country/cross country:0.3, media maratón/semi-marathon/half marathon:0.3, 4x400:0.3|relevo 4x400;relais 4x400, relevo mixto/relais mixte/mixed relay:0.05, ultramaratón/ultra-marathon/ultramarathon:0.05|ultra'
			},
			{
				text: { es: 'Di un deporte que se juegue con pelota', fr: 'Dis un sport qui se joue avec un ballon ou une balle', en: 'Name a sport played with a ball' },
				ban: ['deporte', 'sport', 'pelota', 'balón', 'ballon', 'balle', 'ball'],
				a: 'fútbol/football/football:30|futbol;soccer, baloncesto/basket-ball/basketball:16|basket, tenis/tennis/tennis:12, voleibol/volley-ball/volleyball:7|voley;volley, balonmano/handball/handball:4, golf:4, rugby:3, béisbol/baseball/baseball:3|beisbol, pádel/padel/padel:3|padel, ping pong/ping-pong/table tennis:2|tenis de mesa;tennis de table, waterpolo/water-polo/water polo:1.5, fútbol americano/football américain/american football:1.5, hockey:1, críquet/cricket/cricket:1, squash:0.8, bolos/bowling/bowling:0.6, frontón/pelote basque/pelota:0.6|pelota vasca;jai alai, petanca/pétanque/pétanque:0.5, billar/billard/billiards:0.5|snooker;pool, fútbol sala/futsal/futsal:0.5, polo:0.3, softball:0.2|sóftbol, balón prisionero/balle aux prisonniers/dodgeball:0.2, lacrosse:0.1, netball:0.1, croquet:0.1, korfball:0.05, hurling:0.05, sepak takraw:0.05, quidditch:0.02, balle pelote/balle pelote/balle pelote:0.01'
			}
		]
	},
	{
		id: 'geografia',
		name: { es: 'Geografía', fr: 'Géographie', en: 'Geography' },
		blurb: { es: 'Países, ríos, montañas, mares e islas.', fr: 'Pays, fleuves, montagnes, mers et îles.', en: 'Countries, rivers, mountains, seas and islands.' },
		color: '#b8a6e3',
		prompts: [
			{
				text: { es: 'Di un país de África', fr: 'Dis un pays d’Afrique', en: 'Name a country in Africa' },
				ban: ['país', 'pays', 'country', 'áfrica', 'afrique', 'africa'],
				a: 'Egipto/Égypte/Egypt:14, Marruecos/Maroc/Morocco:12, Sudáfrica/Afrique du Sud/South Africa:9, Nigeria:6, Kenia/Kenya/Kenya:5, Senegal/Sénégal/Senegal:5, Argelia/Algérie/Algeria:4, Etiopía/Éthiopie/Ethiopia:3, Túnez/Tunisie/Tunisia:3, Camerún/Cameroun/Cameroon:3, Ghana:3, Congo:3|república democrática del congo;rdc;rd congo;drc, Costa de Marfil/Côte d’Ivoire/Ivory Coast:2|cote d’ivoire, Madagascar:2, Malí/Mali/Mali:2, Angola:1.5, Tanzania/Tanzanie/Tanzania:1.5, Libia/Libye/Libya:1, Sudán/Soudan/Sudan:1, Somalia/Somalie/Somalia:1, Uganda/Ouganda/Uganda:1, Ruanda/Rwanda/Rwanda:1, Mozambique:0.8, Zimbabue/Zimbabwe/Zimbabwe:0.8, Namibia/Namibie/Namibia:0.6, Guinea/Guinée/Guinea:0.5, Botsuana/Botswana/Botswana:0.4, Zambia/Zambie/Zambia:0.4, Guinea Ecuatorial/Guinée équatoriale/Equatorial Guinea:0.4, Gabón/Gabon/Gabon:0.4, Níger/Niger/Niger:0.4, Burkina Faso:0.4, Chad/Tchad/Chad:0.3, Benín/Bénin/Benin:0.3, Togo:0.3, Mauritania/Mauritanie/Mauritania:0.3, Sierra Leona/Sierra Leone/Sierra Leone:0.2, Liberia/Libéria/Liberia:0.2, Eritrea/Érythrée/Eritrea:0.1, Yibuti/Djibouti/Djibouti:0.1, Burundi:0.1, Malaui/Malawi/Malawi:0.1, Cabo Verde/Cap-Vert/Cape Verde:0.1, Mauricio/Maurice/Mauritius:0.1, Gambia/Gambie/Gambia:0.1, Seychelles:0.05, Lesoto/Lesotho/Lesotho:0.05, Sudán del Sur/Soudan du Sud/South Sudan:0.05, República Centroafricana/Centrafrique/Central African Republic:0.05, Esuatini/Eswatini/Eswatini:0.03|suazilandia;swaziland, Comoras/Comores/Comoros:0.03, Guinea-Bisáu/Guinée-Bissau/Guinea-Bissau:0.03, Santo Tomé y Príncipe/Sao Tomé-et-Principe/São Tomé and Príncipe:0.02'
			},
			{
				text: { es: 'Di un río', fr: 'Dis un fleuve ou une rivière', en: 'Name a river' },
				ban: ['río', 'rio', 'fleuve', 'rivière', 'river'],
				a: 'Amazonas/Amazone/Amazon:22, Nilo/Nil/Nile:18, Ebro/Èbre/Ebro:6, Sena/Seine/Seine:6, Misisipi/Mississippi/Mississippi:5, Danubio/Danube/Danube:5, Támesis/Tamise/Thames:4, Rin/Rhin/Rhine:3, Guadalquivir:3, Tajo/Tage/Tagus:3|tejo, Duero/Douro/Douro:2, Loira/Loire/Loire:2, Ganges/Gange/Ganges:2, Yangtsé/Yangtsé/Yangtze:1.5|yangtze, Volga:1.2, Mosa/Meuse/Meuse:1|maas, Ródano/Rhône/Rhone:1, Tíber/Tibre/Tiber:0.8, Orinoco/Orénoque/Orinoco:0.8, Escalda/Escaut/Scheldt:0.6|schelde, Po/Pô/Po:0.6, Guadiana:0.5, Elba/Elbe/Elbe:0.5, Paraná:0.5|parana, Congo:0.5, Miño/Minho/Minho:0.4, Misuri/Missouri/Missouri:0.4, Colorado:0.4, Mekong/Mékong/Mekong:0.4, Níger/Niger/Niger:0.3, Garona/Garonne/Garonne:0.2, Zambeze/Zambèze/Zambezi:0.2, Éufrates/Euphrate/Euphrates:0.2, Tigris/Tigre/Tigris:0.2, Indo/Indus/Indus:0.2, Jordán/Jourdain/Jordan:0.2, Júcar/Júcar/Júcar:0.2|jucar, Magdalena:0.2, Manzanares:0.2, Segura:0.1, Dordoña/Dordogne/Dordogne:0.1, Oder:0.1, Vístula/Vistule/Vistula:0.1, Amarillo/fleuve Jaune/Yellow River:0.1|huang he, San Lorenzo/Saint-Laurent/St. Lawrence:0.1, Pisuerga:0.1, Sambre:0.05, Dniéper/Dniepr/Dnieper:0.05, Lena:0.05, Obi/Ob/Ob:0.03, Senne:0.03'
			},
			{
				text: { es: 'Di una montaña', fr: 'Dis une montagne', en: 'Name a mountain' },
				ban: ['montaña', 'montagne', 'mountain', 'monte', 'mont'],
				a: 'Everest:30, Mont Blanc/mont Blanc/Mont Blanc:8|montblanc, Kilimanjaro/Kilimandjaro/Kilimanjaro:8, Teide:6, Aconcagua:5, Monte Fuji/mont Fuji/Mount Fuji:4|fuji, Mulhacén:3|mulhacen, Aneto:3, K2:3, Cervino/Cervin/Matterhorn:2|matterhorn, Montserrat:1.5, Vesubio/Vésuve/Vesuvius:1.5, Etna:1, Olimpo/Olympe/Olympus:1, Denali:0.6|mckinley, Chimborazo:0.4, Veleta:0.4, Annapurna:0.3, Cotopaxi:0.3, Elbrus:0.3, Popocatépetl:0.3|popocatepetl, Monte Sinaí/mont Sinaï/Mount Sinai:0.2|sinaí, Moncayo:0.2, Pico de Orizaba/pic d’Orizaba/Pico de Orizaba:0.2|orizaba, Mont Ventoux/mont Ventoux/Mont Ventoux:0.2|ventoux, Monte Perdido/mont Perdu/Monte Perdido:0.2, Kangchenjunga:0.1|kanchenjunga, Lhotse:0.1, Nanga Parbat:0.1, Huascarán:0.1|huascaran, Eiger:0.1, Jungfrau:0.1, Ben Nevis:0.1, Monte Rosa/mont Rose/Monte Rosa:0.1, Ararat:0.1, Makalu:0.05, Toubkal:0.05, Pic du Midi:0.05, Botrange/signal de Botrange/Botrange:0.03, Puy de Dôme/puy de Dôme/Puy de Dôme:0.05, Kebnekaise:0.02, Ojos del Salado:0.03, Pico Bolívar/pic Bolívar/Pico Bolívar:0.03'
			},
			{
				text: { es: 'Di un océano o un mar', fr: 'Dis un océan ou une mer', en: 'Name an ocean or a sea' },
				ban: ['océano', 'oceano', 'océan', 'ocean', 'mar', 'mer', 'sea'],
				a: 'Mediterráneo/Méditerranée/Mediterranean:22, Atlántico/Atlantique/Atlantic:20, Pacífico/Pacifique/Pacific:18, Índico/océan Indien/Indian Ocean:6|indico;indien, Cantábrico/mer Cantabrique/Cantabrian Sea:4, Mar Muerto/mer Morte/Dead Sea:4, Caribe/mer des Caraïbes/Caribbean:4, Mar Rojo/mer Rouge/Red Sea:3, Mar del Norte/mer du Nord/North Sea:3, Ártico/Arctique/Arctic:3, Antártico/océan Austral/Southern Ocean:2|austral, Báltico/Baltique/Baltic:2, Mar Negro/mer Noire/Black Sea:2, Caspio/mer Caspienne/Caspian:1, Egeo/mer Égée/Aegean:1, Adriático/Adriatique/Adriatic:1, Mar de Alborán/mer d’Alboran/Alboran Sea:0.5|alborán, Mar Menor:0.4, Jónico/mer Ionienne/Ionian Sea:0.3, Tirreno/mer Tyrrhénienne/Tyrrhenian Sea:0.3, Mar de Irlanda/mer d’Irlande/Irish Sea:0.2, Mar de Japón/mer du Japon/Sea of Japan:0.2, Mar de China Meridional/mer de Chine méridionale/South China Sea:0.2|mar de china, Mar de Liguria/mer Ligurienne/Ligurian Sea:0.1, Mar de Noruega/mer de Norvège/Norwegian Sea:0.1, Mar de Bering/mer de Béring/Bering Sea:0.1, Mar Arábigo/mer d’Arabie/Arabian Sea:0.1, Mar de los Sargazos/mer des Sargasses/Sargasso Sea:0.1|sargazos, Mar del Coral/mer de Corail/Coral Sea:0.1, Mar de Aral/mer d’Aral/Aral Sea:0.1, Mar Blanco/mer Blanche/White Sea:0.05, Mar de Barents/mer de Barents/Barents Sea:0.05|barents, Mar de Tasmania/mer de Tasman/Tasman Sea:0.05, Mar Amarillo/mer Jaune/Yellow Sea:0.05, Mar de Mármara/mer de Marmara/Sea of Marmara:0.05, Mar de Weddell/mer de Weddell/Weddell Sea:0.02, Mar de Ross/mer de Ross/Ross Sea:0.02, Mar de Wadden/mer des Wadden/Wadden Sea:0.02'
			},
			{
				text: { es: 'Di una ciudad de Asia', fr: 'Dis une ville d’Asie', en: 'Name a city in Asia' },
				ban: ['ciudad', 'ville', 'city', 'asia', 'asie'],
				a: 'Tokio/Tokyo/Tokyo:20, Pekín/Pékin/Beijing:10|beijing;pekin, Shanghái/Shanghai/Shanghai:7|shanghai, Seúl/Séoul/Seoul:7|seul, Bangkok:6, Hong Kong:5, Dubái/Dubaï/Dubai:5|dubai, Singapur/Singapour/Singapore:4, Bombay/Bombay/Mumbai:3|mumbai, Nueva Delhi/New Delhi/New Delhi:3|delhi, Kioto/Kyoto/Kyoto:2, Osaka:2, Estambul/Istanbul/Istanbul:2, Manila/Manille/Manila:1.5, Yakarta/Jakarta/Jakarta:1.5, Kuala Lumpur:1.2, Hanói/Hanoï/Hanoi:1|hanoi, Ho Chi Minh:0.8|saigón;saigon, Taipéi/Taipei/Taipei:0.8|taipei, Doha:0.6, Abu Dabi/Abou Dabi/Abu Dhabi:0.5|abu dhabi, Riad/Riyad/Riyadh:0.4, Teherán/Téhéran/Tehran:0.4, Jerusalén/Jérusalem/Jerusalem:0.4, Hiroshima:0.4, Bagdad/Bagdad/Baghdad:0.3, Katmandú/Katmandou/Kathmandu:0.3|katmandu, Calcuta/Calcutta/Kolkata:0.3, Bangalore:0.2|bengaluru, Beirut/Beyrouth/Beirut:0.2, Tel Aviv:0.2, Macao/Macao/Macau:0.2, Karachi:0.1, Daca/Dacca/Dhaka:0.1, Colombo:0.1, Phnom Penh:0.1, Busan:0.1, Nagasaki:0.1, Shenzhen:0.1, Cantón/Canton/Guangzhou:0.1|guangzhou, Kabul/Kaboul/Kabul:0.1, Damasco/Damas/Damascus:0.1, Lahore:0.05, Rangún/Rangoun/Yangon:0.05, Ulán Bator/Oulan-Bator/Ulaanbaatar:0.05, Samarcanda/Samarcande/Samarkand:0.05, Nara:0.05, Chengdu:0.05, Xi’an:0.05|xian, Amán/Amman/Amman:0.05, Vientián/Vientiane/Vientiane:0.03, Almaty:0.03, Taskent/Tachkent/Tashkent:0.03, Mascate/Mascate/Muscat:0.03'
			},
			{
				text: { es: 'Di una isla', fr: 'Dis une île', en: 'Name an island' },
				ban: ['isla', 'île', 'ile', 'island'],
				a: 'Mallorca/Majorque/Majorca:12|mallorca, Ibiza:8, Tenerife:7, Gran Canaria:5, Sicilia/Sicile/Sicily:5, Cerdeña/Sardaigne/Sardinia:4, Córcega/Corse/Corsica:4, Bali:4, Madagascar:4, Cuba:4, Islandia/Islande/Iceland:3, Groenlandia/Groenland/Greenland:3, Menorca/Minorque/Minorca:3, Lanzarote:3, Creta/Crète/Crete:2, Hawái/Hawaï/Hawaii:2, Mykonos:1.5, Santorini/Santorin/Santorini:1.5, Puerto Rico/Porto Rico/Puerto Rico:1.5, Fuerteventura:1.5, Jamaica/Jamaïque/Jamaica:1, La Palma:1, Formentera:1, Malta/Malte/Malta:1, Chipre/Chypre/Cyprus:1, Irlanda/Irlande/Ireland:1, Gran Bretaña/Grande-Bretagne/Great Britain:0.8, Tahití/Tahiti/Tahiti:0.6, Isla de Pascua/île de Pâques/Easter Island:0.6|pascua, Galápagos:0.6|galapagos, Maldivas/Maldives/Maldives:0.6, Mauricio/Maurice/Mauritius:0.5, El Hierro:0.5, La Gomera:0.5, Reunión/La Réunion/Réunion:0.4|reunion, Capri:0.4, Martinica/Martinique/Martinique:0.3, Guadalupe/Guadeloupe/Guadeloupe:0.3, Borneo/Bornéo/Borneo:0.3, Sri Lanka:0.3, Taiwán/Taïwan/Taiwan:0.3, Bora Bora:0.3, Sumatra:0.2, Java:0.2, Tasmania/Tasmanie/Tasmania:0.2, Zanzíbar/Zanzibar/Zanzibar:0.2, Rodas/Rhodes/Rhodes:0.2, Corfú/Corfou/Corfu:0.2, Phuket:0.2, Fiyi/Fidji/Fiji:0.2|fiji, Hokkaido:0.1, Okinawa:0.1, Isla de Man/île de Man/Isle of Man:0.1, Jersey:0.1, Elba/île d’Elbe/Elba:0.1, Lampedusa:0.1, Ischia:0.05, Cabrera:0.05, Isla de Ré/île de Ré/Île de Ré:0.05, Socotra:0.03, Svalbard:0.03|spitsbergen, Gotland:0.03, Belle-Île:0.03, Texel:0.02'
			},
			{
				text: { es: 'Di una capital de América', fr: 'Dis une capitale d’Amérique', en: 'Name a capital city in the Americas' },
				ban: ['capital', 'capitale', 'américa', 'amérique', 'america'],
				a: 'Washington:12, Buenos Aires:12, Ciudad de México/Mexico/Mexico City:10|méxico;cdmx;mexico df, Lima:8, Bogotá:8|bogota, Santiago:7|santiago de chile, Caracas:5, Quito:4, La Habana/La Havane/Havana:4|habana, Montevideo:4, Ottawa:4, Brasilia/Brasília/Brasília:3, Asunción/Asunción/Asunción:3|asuncion, La Paz:3, San José:1.5|san jose, Panamá/Panama/Panama City:1.5|ciudad de panamá, Santo Domingo/Saint-Domingue/Santo Domingo:1.5, Sucre:1, Managua:1, Tegucigalpa:1, San Salvador:1, Ciudad de Guatemala/Guatemala/Guatemala City:1|guatemala, San Juan:0.6, Puerto Príncipe/Port-au-Prince/Port-au-Prince:0.3, Kingston:0.3, Belmopán/Belmopan/Belmopan:0.1|belmopan, Nasáu/Nassau/Nassau:0.1, Georgetown:0.05, Paramaribo:0.05, Puerto España/Port-d’Espagne/Port of Spain:0.03, Cayena/Cayenne/Cayenne:0.02, Bridgetown:0.02, Castries:0.01, Roseau:0.01, Basseterre:0.01, Kingstown:0.01'
			}
		]
	}
];
