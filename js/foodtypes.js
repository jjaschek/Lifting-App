// Lebensmittel nach Typ ordnen (Fleisch, Käse, Obst …): automatisch aus dem Namen erkannt, vom Nutzer änderbar (food.type).
import { fold } from './util.js';

/** Reihenfolge = Reihenfolge in den Listen */
export const FOOD_TYPES = [
  ['fleisch', 'Fleisch & Geflügel'], ['wurst', 'Wurst & Aufschnitt'], ['fisch', 'Fisch & Meeresfrüchte'], ['veggie', 'Fleischersatz & Tofu'], ['ei', 'Eier'],
  ['kaese', 'Käse'], ['milch', 'Milch, Joghurt & Quark'], ['protein', 'Protein & Supplemente'], ['brot', 'Brot & Brötchen'], ['getreide', 'Nudeln, Reis & Müsli'],
  ['gemuese', 'Gemüse, Kartoffeln & Bohnen'], ['obst', 'Obst'], ['nuss', 'Nüsse & Samen'], ['gericht', 'Fertige Gerichte'], ['sosse', 'Soßen, Öle & Aufstriche'],
  ['suess', 'Süßes & Snacks'], ['getraenk', 'Getränke'], ['sonst', 'Sonstiges'],
];
export const TYPE_NAME = Object.fromEntries(FOOD_TYPES);

// Erste passende Regel gewinnt. Im Deutschen entscheidet das Wortende (Käsekuchen = Kuchen), deshalb \b nach dem Grundwort;
// Zutaten, die oft nur Geschmack sind (Gemüse, Nüsse, Obst), stehen zuletzt. Die Muster laufen wie die Namen durch fold().
const RULES = [
  ['wurst', '(leber|fleisch)käs(e|)\\b|fleischsalat|(schinken|schweine)speck|pfefferbeißer|bifi\\b|jerky'],
  ['protein', 'whey|casein|protein ?-?(pulver|shake|riegel|bar|isolat|crisp)|eiweiß ?-?(pulver|shake|riegel|isolat)|isolate?\\b|[ck]reatin|weight ?gainer|\\b(eaa|bcaa)s?\\b'],
  ['sosse', 'nutella|nuss-? ?nougat-? ?creme|(erdnuss|mandel|cashew|nuss|kürbiskern) ?-?(butter|mus|creme)\\b|peanut ?butter|tahin'],
  ['gericht', 'pizza|lasagne|eintopf|suppe\\b|auflauf|\\b(cheese|ham|chicken|big mac ?)?burger\\b(?!.*(patty|bun|brot|käse))|döner|dürüm|sandwich|chili (con|sin)|risotto|paella|sushi|ramen|flammkuchen|quiche|bolognese|carbonara|fertiggericht|frikassee|ragout|(nudel|kartoffel|reis|couscous|geflügel|thunfisch|eier|krabben|hirten|gurken|kraut|bohnen)salat|\\bbowl\\b|maultasche|kartoffelpuffer|pfannkuchen|butter chicken|tikka|gefüllte|\\bwraps? mit|\\bcurry\\b(?!.*(pulver|wurst|sauce|soße|ketchup|paste))'],
  ['milch', '(hafer|soja|mandel|reis|kokos|erbsen|dinkel|cashew)-? ?(drink|milch)|barista|kakao ?(drink|getränk)|(eis)?kaffee ?(drink|weißer)|kaffeesahne|müllermilch|milchreis|milchmisch\\w*'],
  ['getraenk', '(?<!im eigenen )(säft|saft|schorle|nektar|limonade|\\blimo|eistee|tee|kaffee|espresso|cappuccino|macchiato|(mineral|trink|tafel|leitungs|heil|kokos|tonic ?)wasser|wasser|bier|radler|pils|(?<!sch)wein|sekt|prosecco|smoothie|energy ?drink|energydrink|sirup|likör|vodka|wodka|gin|rum|whisky|aperol|spritz|kombucha|getränk)\\b|\\b(coca|cola|pepsi|fanta|sprite|spezi|red bull|monster energy|mezzo ?mix|bionade|fritz|gatorade|powerade)\\b|isotonisch|kakaogetränk'],
  ['suess', '\\w*(kuchen|torte|strudel|schokolade|riegel|kekse?|plätzchen|pralinen?|bonbons?|gummi|weingummi|fruchtgummi|lakritz|muffins?|donuts?|croissants?|brownies?|cookies?|(?<!waffel)waffeln?|stollen|lebkuchen|zwieback|berliner|krapfen|chips|flips|popcorn|nachos|cracker|salzstangen|marshmallows?|sorbet|eiscreme|wassereis|(?<!r)eis|gelato|ice ?cream|zucker|chocolate|milchschnitte|marzipan|tiramisu|mousse|bällchen süß)\\b|haribo|milka|ritter sport|snickers|\\bmars\\b|twix|bounty|kitkat|kinder (riegel|bueno|schoko|pingui|überraschung)|duplo|hanuta|knoppers|raffaello|oreo|m&m|toffifee|lindt|merci|pringles|tortilla ?chips|gummibär|goldbären|süßstoff|xylit|erythrit'],
  ['wurst', '\\w*(wurst|würstchen|würste|schinken|salami|wiener|aufschnitt|speck|bacon|kass?eler|lyoner|mortadella|chorizo|cabanossi|krakauer|bockwurst|prosciutto|serrano|bresaola|pastrami|mett|landjäger|debre[cz]iner|leberpastete|sülze|corned ?beef|nürnberger|frankfurter|hot ?dog)\\b'],
  ['sosse', '\\w*(soßen?|saucen?|ketchup|senf|mayo|mayonnaise|remoulade|dressing|pesto|essig|(?<!h)öl|margarine|butter|schmalz|aufstrich|streichcreme|marmelade|konfitüre|gelee|honig|brühe|bouillon|fond|hummus|tzatziki|zaziki|dip|guacamole|salsa|aioli|gewürz|gewürzmischung|salz|currypulver|paprikapulver|zimt|sriracha|tabasco|tomatenmark|ajvar|vinaigrette|maggi|agavendicksaft|ahornsirup|zuckerrübensirup)\\b|\\blätta|\\brama\\b|olive oil'],
  ['milch', '\\w*(joghurt|jogurt|yoghurt|yogurt|skyr|quark|topfen|pudding|sahne|schmand|crème fraîche|creme fraiche|creme ?fine|buttermilch|kefir|ayran|lassi|molke|milch|kondensmilch|milchpulver|griebrei|grießbrei|grießpudding|dickmilch|milk|cream|rahm|desserts?|vla|dessertcreme|panna cotta)\\b|quarkcreme|quarkspeise|quarkzubereitung|joghurterzeugnis|fruchtzwerg|actimel|activia|almighurt|monte\\b|ehrmann high protein|proteinpudding'],
  ['kaese', '\\w*käse(scheiben|zubereitung|aufschnitt|würfel|sticks?|snack|alternative|stange|reibe)?\\b|käse |\\w*(gouda|emmentaler|mozz?arella|feta|parmesan|cheddar|camembert|brie|edamer|gorgonzola|roquefort|tilsiter|leerdamm?er|maasdamer|butterkäse|halloumi|grana padano|pecorino|ricotta|mascarpone|burrata|gruyere|gruyère|raclette|limburger|harzer|cottage ?cheese|cheese|philadelphia|babybel|manchego|appenzeller|provolone|obazda|handkäse|bavaria blu|miree|exquisa|almette)\\b'],
  ['fisch', 'fisch|lachs|forelle|kabeljau|seelachs|makrele|hering|matjes|sardine|sardelle|garnele|shrimp|krabbe|scampi|muschel|calamari|tintenfisch|dorade|zander|scholle|heilbutt|\\baal\\b|barsch|karpfen|hecht|pangasius|tilapia|dorsch|surimi|kaviar|salmon|tuna|hummer|sprotte|schlemmerfilet|austern|steinbutt|brasse|rotbarsch|seehecht|bismarck|rollmops|iglo filegro'],
  ['ei', '\\b(ei|eier|egg|eggs|eigelb|eiklar|eiweiß|vollei)\\b|(hühner|frei|bio|rühr|spiegel|freiland|boden|wachtel)-?(ei|eier)\\b|omelett|flüssigei'],
  ['getreide', 'nudel|spaghetti|spaghettini|tagliatelle|penne|pasta|fusilli|farfalle|rigatoni|makkaroni|tortellini|tortelloni|ravioli|spätzle|gnocchi|teigwaren|\\w*reis\\b|basmati|haferflocken|\\bhafer\\w*|flocken|müsli|muesli|granola|cornflakes|cereal|couscous|bulgur|quinoa|hirse|polenta|grieß|\\w*mehl\\b|stärke|hefe\\b|backpulver|weizenkleie|oats|porridge|ebly|amaranth|buchweizen|graupen|getreide|\\brice\\b|noodle|knödel'],
  ['fleisch', 'fleisch|hähnchen|hühn|huhn|chicken|\\bpute|truthahn|turkey|rind|schwein|steak|schnitzel|\\bhack|hackfleisch|gehacktes|filet|lamm|kalb|\\bente\\b|\\benten|\\bgans\\b|gänse|beef|\\bpork|frikadelle|bulette|gyros|kebab|nugget|cordon bleu|wild(fleisch|schwein|ragout|gulasch)|hirsch|\\breh|leber\\b|roulade|gulasch|kotelett|cevapcici|geflügel|tatar|\\bham\\b|hüfte|rumpsteak|entrecote|spareribs|patty|köttbullar|(?<!ge)braten\\b|kaninchen|innereien'],
  ['brot', '\\w*(brot|brote|brötchen|toast|baguette|ciabatta|brezel|breze|laugenstange|laugengebäck|knäckebrot|wraps?|tortillas?|fladen|pita|naan|bagels?|buns?|semmel|knäcke|pumpernickel|focaccia|bread|schrippe|filinchen|piadina|grissini)\\b'],
  ['gemuese', 'gemüse|hülsenfr|kartoffel|pommes|kroketten|rösti|wedges|tomate|paprika|gurke|zwiebel|möhre|karotte|brokkoli|broccoli|kohl|spinat|salat|zucchini|aubergine|pilz|champignon|pfifferling|\\bmais|zuckermais|erbse|bohne|linse|kidney|lauch|porree|spargel|sellerie|fenchel|radieschen|rettich|rote bete|kürbis(?!kern)|avocado|olive|mangold|rucola|knoblauch|ingwer|artischocke|süßkartoffel|pastinake|rübe|sprossen|edamame|lupine|kraut|algen|kapern|peperoni|jalape|petersilie|schnittlauch|basilikum|pak choi|wirsing|chicoree|kresse'],
  ['nuss', 'nuss|nüsse|mandel|pistazie|cashew|macadamia|pekan|maroni|marone|leinsamen|chia|sesam|sonnenblumenkern|kürbiskern|pinienkern|studentenfutter|kokosraspel|kokosflocken|hanfsamen|mohn\\b|\\bnuts?\\b|almond|peanut|flohsamen|\\bkerne'],
  ['obst', 'apfel|äpfel|birne|banane|beere|kirsche|traube|orange|mandarine|clementine|zitrone|limette|grapefruit|pampelmuse|kiwi|mango|ananas|melone|pfirsich|nektarine|aprikose|pflaume|zwetschge|mirabelle|dattel|feige|rosine|papaya|maracuja|passionsfrucht|granatapfel|litschi|lychee|rhabarber|quitte|physalis|kaki|obst|frucht|früchte|fruit|kokos|kompott|berries|johannisbeer|sultanine|korinthe|guave|apple|sharon'],
  ['suess', 'schoko|dessert|kakao|karamell|keks|nougat|brownie|süßigkeit|snack|gebäck|\\bcake'],
].map(([t, rx]) => [t, new RegExp(fold(rx))]);
// Englische und französische Bezeichnungen aus der Produktdatenbank, erst wenn oben nichts passt
RULES.push(...[
  ['suess', 'choco|chocolat|cioccolato|candy|candies|gumm(i|y)|caramel|cheesecake|biscuit|cracker|wafer|panettone|fruit bar|crisps|jelly|zartbitter|vollmilch\\b'],
  ['getraenk', '\\b(juice|coffee|tea|water|lemonade|soda|beer|drink|iced|latte|matcha|squash|cocktail|shake|energy|tonic|eau|sirop|syrup)\\b|alkoholfrei'],
  ['sosse', '\\b(honey|spread|olio|huile|vinegar|aceto|balsamico?|confiture|jam|beurre|paste|sugo|pomodoro|salt|pepper|pfeffer|gewürze|spice|creme?|crema)\\b|kräuter'],
  ['kaese', '\\b(fromage|queso|parmigiano|reggiano|formaggio|peynir)\\b'], ['milch', '\\b(lait|yaourt)\\b'],
  ['fleisch', '\\b(poulet|pollo|porc|boeuf|viande|canard|meat|lamb|carne|duck)\\b|geschnetzeltes'], ['wurst', '\\b(jambon|salame|salsiccia|saucisson|sausages?|jamon)\\b'],
  ['fisch', '\\b(thon|prawns?|fish|saumon|crab|cod)\\b'], ['gericht', '\\b(soup|noodles?|burgers?)\\b'], ['getreide', '\\b(corn|flakes|riso|riz|maccaroni|cannelloni|vollkorn|dinkel|crunchy|farina|harina)\\b'],
  ['brot', '\\b(pain|rolls|baguettes)\\b|kruste\\b'], ['gemuese', '\\b(beans?|vegetables?|legumes|potato(es)?|tomato(es)?|onions?|lentilles|carottes|spinach|passata|cornichons|garlic|fries|maniok)\\b'],
  ['obst', '\\b(strawberr|raspberr|blueberr|cherr|peach|lemon|coconut|banan|pomme|dates|pineapple|fraise|citron)'], ['nuss', '\\b(seeds|hazelnuts?|noix|pistache)\\b'], ['protein', 'protein|vitamin|magnesium|\\bzink\\b|omega-? ?3|elektrolyt|kollagen|collagen'],
].map(([t, rx]) => [t, new RegExp(fold(rx))]));
/** In der Produktdatenbank fehlen teils die Umlaute („Hhnchen“, „Kse“): vor dem Erkennen reparieren */
const FIXES = [[/(?<!e)kse/g, 'kase'], [/hh?nchen/g, 'hahnchen'], [/msli/g, 'musli'], [/brtchen/g, 'brotchen'], [/wrst/g, 'wurst'], [/frchte/g, 'fruchte'], [/gemse/g, 'gemuse'], [/nsse/g, 'nusse'], [/sptzle/g, 'spatzle'], [/krbis/g, 'kurbis'], [/kruter/g, 'krauter'], [/(raps|oliven|blumen)l\b/g, '$1ol'], [/mhre/g, 'mohre'], [/pltzchen/g, 'platzchen'], [/getrnk/g, 'getrank'], [/hlsen/g, 'hulsen']];
const norm = s => FIXES.reduce((x, [a, b]) => x.replace(a, b), fold(s));
const VEGAN = new RegExp(fold('vegan|vegetari|veggie|pflanzlich|plant.?based|fleischersatz')), VEG = new RegExp(fold('tofu|tempeh|seitan|planted|beyond meat|like meat|sojaschnetzel|sojagranulat|sojageschnetzel|falafel|jackfruit|endori|vivera|garden gourmet|veggie'));

// Grundnahrungsmittel tragen ihre Gruppe schon im BLS-Schlüssel
const BLS = { B: 'brot', C: 'getreide', D: 'suess', E1: 'ei', E: 'getreide', F: 'obst', G: 'gemuese', H0: 'getreide', H1: 'nuss', H2: 'nuss', H3: 'nuss', H4: 'nuss', H8: 'veggie', H9: 'veggie', H: 'gemuese', K: 'gemuese',
  M1: 'milch', M2: 'milch', M7: 'milch', M8: 'milch', M: 'kaese', N: 'getraenk', P: 'getraenk', Q: 'sosse', R: 'sosse', S: 'suess', T: 'fisch', U: 'fleisch', V: 'fleisch', W: 'wurst', X: 'gericht', Y: 'gericht' };
const find = s => { for (const [t, rx] of RULES) if (rx.test(s)) return t; return ''; };

const cache = new Map();
/** Typ aus Schlüssel und Namen */
export function autoType(p) {
  const id = `${p.key}|${p.name}|${p.brand || ''}`; if (cache.has(id)) return cache.get(id);
  const full = norm(p.name), head = full.split(/,|\(| (?:mit|in|im|auf|ohne|aus|nach|with) /)[0].trim() || full;   // „Joghurt mit Erdbeeren“ ist Joghurt
  let t = '', b = String(p.key || '').startsWith('bls:') ? p.key.slice(4) : '';
  if (b) {
    t = BLS[b.slice(0, 2)] || BLS[b[0]] || '';
    const n = find(head);   // Ausnahmen innerhalb einer BLS-Gruppe
    if ((/^[FGC]/.test(b) && (n === 'getraenk' || n === 'milch')) || (/^(M7|C5|H8|S1)/.test(b) && n) || (/^K/.test(b) && n === 'suess')) t = n;
  } else {
    t = find(head) || find(full);
    if (VEG.test(full) && (!['gericht', 'sosse', 'suess', 'brot'].includes(t) || /burger/.test(full))) t = 'veggie';
    else if (VEGAN.test(full) && ['fleisch', 'wurst', 'fisch', 'ei', ''].includes(t)) t = 'veggie';
    t = t || find(norm(p.brand || ''));
  }
  t = t || 'sonst'; if (cache.size > 3000) cache.clear(); cache.set(id, t); return t;
}
export const typeOf = p => (TYPE_NAME[p.type] ? p.type : autoType(p));
/** [[Typ, Name, Lebensmittel[]]] in fester Reihenfolge, leere Typen fehlen */
export function groupFoods(list) {
  const m = {}; for (const p of list) (m[typeOf(p)] = m[typeOf(p)] || []).push(p);
  return FOOD_TYPES.filter(([k]) => m[k]).map(([k, l]) => [k, l, m[k]]);
}
