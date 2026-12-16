// Answers that are correct but rarely given. They are merged into each prompt of the
// matching day (same order as the day file) so that a valid answer is never rejected.
// Format: "word|alias;alias, word, ..." (rarity defaults to EXTRA_SHARE %).
import type { Lang } from '../game/types';

export const EXTRA_SHARE = 0.05;

export const EXTRA: Record<Lang, string[][]> = {
	es: [
		[
			'plátano macho|plátano de freír, guayaba, uva blanca|uva, kumquat, lima, cidra, caqui|kaki, chirimoya, durián|durian, yaca|jackfruit, uchuva|physalis;aguaymanto, lúcuma, mamey, granadilla, babaco, guanábana, longan, albaricoque|damasco;albaricoque, nectarina, sandía amarilla, cereza amarilla, frambuesa amarilla, yuzu, bergamota, pepino dulce, nance, pomelo amarillo, mirabel|mirabelle, mangostán, grosella, maracuyá amarillo, melón canario, carambolo, tamarillo'
		],
		[
			'Polonia:2, Ucrania:2, Tailandia:1, Finlandia:1, Islandia:0.8, Kenia:0.5|kenya, Siria:0.5, Libia:0.4, Arabia Saudí:0.4|arabia saudita;arabia, Escocia:0.3, Chequia:0.2|república checa, Moldavia:0.1, Macedonia:0.1|macedonia del norte, Micronesia, Santa Lucía|santa lucia, Gambia'
		],
		[
			'trapecio, trapezoide, pisiforme, piramidal, hueso grande|grande, cuboides, navicular, cuneiforme, occipital, parietal, frontal, temporal, maxilar, cigomático|pómulo;malar, nasal, lagrimal, vómer, palatino, cornete, atlas, axis, ilion|iliaco;ilíaco, isquion, pubis, sesamoideo, carpo, tarso, metacarpiano, metatarsiano, columna|columna vertebral, xifoides, apófisis'
		],
		[
			'lavadora, cesto de la ropa|cesto;cesta, báscula|balanza;peso, peine, cuchilla|maquinilla;afeitadora;cuchilla de afeitar, desodorante, crema, perfume|colonia, gel|gel de ducha, toallero, enchufe, luz|lámpara;bombilla, ventana, puerta, azulejos|baldosas;azulejo, alfombra, botiquín, medicinas|medicamentos, tijeras, hilo dental, enjuague bucal|colutorio, algodón, bastoncillos, pañuelos, ambientador, desatascador, papelera|cubo de basura, armario, estantería, radiador, calefactor, extractor, patito de goma|patito, tapón, sales de baño, maquillaje, laca, plancha de pelo|plancha, cepillo de pelo, rizador, cuchilla, pinzas, colgador|percha, cortina de ducha, mampara de ducha, alcachofa'
		],
		[
			'órgano, teclado|sintetizador, cajón|cajón flamenco, maracas, pandereta, bongó|bongos, conga, timbal|timbales, platillos, gong, campanas|campana, glockenspiel, celesta, vibráfono, viola, mandolina, charango, cuatro, bouzouki, balalaica, koto, shamisen, guzheng, erhu, tabla, kalimba, djembé|djembe, steel drum|steelpan, bandoneón, concertina, melódica, trompa|corno;corno francés, cornetín, fliscorno, bombardino, sousafón, flautín|piccolo, flauta dulce, flauta de pan, quena, zampoña, txistu, dulzaina, kazoo, guitarra eléctrica, bajo eléctrico, lira, cítara, clavecín|clavicordio;clave, timple, guitarrón, requinto, vihuela, tres, güiro, cencerro, carillón, sacabuche, corneta, laúd árabe|oud'
		],
		[
			'tejón, tiburón tigre, pez león, pez ángel, pez cebra, kudú|kudu, bongo, nyala, jabato|cría de jabalí;rayón, dorífora|escarabajo de la patata, gato atigrado|gato, mangosta rayada|mangosta, oruga, avispón, serpiente rayada|culebra, tapir, ídolo moro, pez cirujano, perca, lubina rayada, gálago, zorrino, quagga, cebra de grevy'
		],
		[
			'Nicosia, Ankara, Tiflis|tbilisi, Ereván|erevan, Bakú|baku, Ciudad del Vaticano|vaticano, Pristina, Andorra, Edimburgo, Cardiff, Belfast, Kiev|kyiv;kíev, Chisináu|chisinau;kishinev, Vilna|vilnius, Liubliana|ljubljana, Tallin|tallinn, Reikiavik|reykjavik, Valeta|la valeta, Skopie|skopje'
		]
	],
	fr: [
		[
			'plantain|banane plantain, goyave, raisin blanc|raisin, kumquat, citron vert|lime, cédrat, kaki, chérimole, durian, jacquier, physalis|amour en cage, mangoustan, abricot, nectarine, pastèque jaune, cerise jaune, framboise jaune, yuzu, bergamote, pepino, mirabelle, groseille, fruit de la passion jaune, melon canari, carambole, tamarillo, coing, longane, corossol, pomelo jaune, kiwi jaune, prune jaune, pitaya jaune, nèfle, ananas victoria'
		],
		[
			'Pologne, Ukraine, Russie, Tunisie, Lituanie, Lettonie, Estonie, Slovénie, Slovaquie, Bulgarie, Roumanie, Serbie, Croatie, Albanie, Macédoine|macédoine du nord, Moldavie, Géorgie, Arménie, Mongolie, Malaisie, Indonésie, Syrie, Libye, Algérie, Éthiopie|ethiopie, Somalie, Mauritanie, Namibie, Zambie, Gambie, Tanzanie, Nigéria|nigeria, Libéria|liberia, Australie, Colombie, Bolivie, Arabie saoudite|arabie, Italie, Turquie, Tchéquie|république tchèque,Micronésie, Sainte-Lucie'
		],
		[
			'trapèze, trapézoïde, pisiforme, pyramidal, grand os, cuboïde, naviculaire|scaphoïde du pied, cunéiforme, occipital, pariétal, frontal, temporal, maxillaire, zygomatique|pommette, nasal, lacrymal, vomer, palatin, cornet, atlas, axis, ilion|iliaque, ischion, pubis, sésamoïde, carpe, tarse, métacarpien, métatarsien, colonne vertébrale|colonne, xiphoïde'
		],
		[
			'machine à laver|lave-linge, panier à linge|panier, balance|pèse-personne, peigne, rasoir, déodorant, crème, parfum, gel douche|gel, porte-serviette, prise, lumière|lampe;ampoule, fenêtre, porte, carrelage|carreaux, tapis, pharmacie|armoire à pharmacie, médicaments, ciseaux, fil dentaire, bain de bouche, coton, cotons-tiges, mouchoirs, désodorisant, ventouse, poubelle, armoire, étagère, radiateur, sèche-serviette, ventilateur, canard en plastique|canard, bouchon, sels de bain, maquillage, laque, lisseur|fer à lisser, brosse à cheveux, pince à épiler, rideau de douche, pommeau de douche|pommeau'
		],
		[
			'orgue, clavier|synthétiseur;synthé, cajón, maracas, tambourin, bongos, conga, timbale|timbales, cymbales, gong, cloches, glockenspiel, célesta, vibraphone, alto, mandoline, charango, bouzouki, balalaïka, koto, shamisen, guzheng, erhu, tabla, kalimba, djembé, steel drum|steelpan, bandonéon, concertina, mélodica, cor|cor d’harmonie, cornet à pistons|cornet, bugle, euphonium, soubassophone, piccolo|petite flûte, flûte à bec, flûte de pan, quena, kazoo, guitare électrique, basse électrique, lyre, cithare, clavecin, guiro, cloche de vache, carillon, sacqueboute, oud, luth, vielle à roue'
		],
		[
			'blaireau, requin-tigre, poisson-lion|rascasse volante, poisson-ange, poisson-zèbre|danio, koudou, bongo, nyala, marcassin, doryphore, chat tigré|chat, mangouste rayée|mangouste, chenille, frelon, couleuvre, tapir, zancle|idole des maures, poisson-chirurgien, perche, bar rayé, galago, quagga, zèbre de grévy, tamia|suisse, numbat, okapi, hyène rayée, serpent corail, lémurien|maki'
		],
		[
			'Nicosie, Ankara, Tbilissi|tbilisi, Erevan, Bakou, Vatican|cité du vatican, Pristina, Andorre-la-Vieille|andorre, Édimbourg|edimbourg, Cardiff, Belfast, Kiev|kyiv;kyïv, Chisinau|chișinău, Vilnius, Ljubljana, Tallinn, Reykjavik, La Valette, Skopje, Podgorica, Sarajevo, Tirana, Minsk, Riga, Saint-Marin, Vaduz, Monaco, Luxembourg, Bratislava, Zagreb, Belgrade, Sofia, Bucarest'
		]
	],
	en: [
		[
			'plantain, guava, green grape|grape;white grape, kumquat, lime, citron, persimmon|kaki, cherimoya|custard apple, durian, jackfruit, physalis|ground cherry;cape gooseberry, mangosteen, apricot, nectarine, yellow watermelon, yellow cherry|rainier cherry, golden raspberry, yuzu, bergamot, pepino, mirabelle, gooseberry, yellow passion fruit, canary melon, star fruit, tamarillo, quince, longan, soursop, yellow kiwi|golden kiwi, yellow plum, yellow dragon fruit, loquat, honeydew, golden apple'
		],
		[
			'Tunisia, Saudi Arabia|arabia, Syria, Libya,Czechia|czech republic,North Macedonia|macedonia, Micronesia, Saint Lucia|st lucia, Tanzania, Zambia, Gambia, Namibia, Liberia, Nigeria, Mauritania, Somalia, Ethiopia, Algeria, Indonesia, Malaysia, Mongolia, Georgia, Armenia, Albania, Serbia, Croatia, Bulgaria, Romania|rumania, Slovenia, Slovakia, Estonia, Latvia, Lithuania, Bolivia, Colombia, Australia, Austria, India, Russia, Cambodia, Bosnia|bosnia and herzegovina'
		],
		[
			'trapezium, trapezoid, pisiform, triquetrum, capitate, hamate, lunate, scaphoid, cuboid, navicular, cuneiform, occipital, parietal, frontal, temporal, maxilla, zygomatic|cheekbone, nasal, lacrimal, vomer, palatine, concha, atlas, axis, ilium, ischium, pubis, sesamoid, carpal, tarsal, metacarpal, metatarsal, spine|backbone, xiphoid, sacrum, coccyx|tailbone, hyoid, stapes|stirrup, incus|anvil, malleus|hammer, talus, calcaneus|heel bone, patella|kneecap, scapula|shoulder blade, sternum|breastbone, mandible|jaw;jawbone'
		],
		[
			'washing machine, laundry basket|hamper, scale|scales, comb, razor, deodorant, lotion|cream, perfume|cologne, shower gel|body wash, towel rail|towel rack, plug|socket, light|lamp;light bulb, window, door, tiles, rug|bath mat, medicine cabinet, medicine|pills, scissors, floss|dental floss, mouthwash, cotton balls|cotton, cotton swabs|q-tips, tissues, air freshener, plunger, bin|trash can, cabinet, shelf, radiator, heater, fan|extractor fan, rubber duck|duck, bath salts, makeup, hairspray, straightener, hairbrush, tweezers, shower curtain, shower head, bath plug, loofah, sink, toilet brush'
		],
		[
			'organ, keyboard|synthesizer;synth, cajon, maracas, tambourine, bongos, conga, timpani|kettle drum, cymbals, gong, bells|tubular bells, glockenspiel, celesta, vibraphone, viola, mandolin, charango, bouzouki, balalaika, koto, shamisen, guzheng, erhu, tabla, kalimba|thumb piano, djembe, steel drum|steelpan, bandoneon, concertina, melodica, french horn|horn, cornet, flugelhorn, euphonium, sousaphone, piccolo, recorder, pan flute|panpipes, kazoo, electric guitar, bass guitar|bass, lyre, zither, harpsichord, guiro, cowbell, carillon, sackbut, oud, lute, hurdy-gurdy'
		],
		[
			'badger, tiger shark, lionfish, angelfish, zebrafish|zebra danio, kudu, bongo, nyala, wild boar piglet|piglet, colorado beetle|potato beetle, tabby cat|tabby;cat, banded mongoose|mongoose, caterpillar, hornet, garter snake|snake, tapir, moorish idol, surgeonfish, perch, striped bass, galago, quagga, grevy’s zebra, chipmunk, numbat, okapi, striped hyena|hyena, coral snake, ring-tailed lemur|lemur, raccoon, skunk, zebra shark, tiger moth'
		],
		[
			'Nicosia, Ankara, Tbilisi, Yerevan, Baku, Vatican City|vatican, Pristina, Andorra la Vella|andorra, Edinburgh, Cardiff, Belfast, Kyiv|kiev, Chisinau, Vilnius, Ljubljana, Tallinn, Reykjavik, Valletta, Skopje, Podgorica, Sarajevo, Tirana, Minsk, Riga, San Marino, Vaduz, Monaco, Luxembourg, Bratislava, Zagreb, Belgrade, Sofia, Bucharest'
		]
	]
};
