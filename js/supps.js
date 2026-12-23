// Supplement-Katalog. Eintrag: id, label, s = Kurzname für die Kachel, n = Nährwerte pro Tagesportion, hint = Hinweis bei Auswahl
// Die Auswahl ist keine Empfehlung. IDs nie ändern – abgehakte Tage verweisen darauf.
const FOOD = 'Kalorien und Nährwerte bitte als Lebensmittel eintragen – das Abhaken zählt sie nicht mit.';
const DOC = 'Nur bei nachgewiesenem Mangel oder nach ärztlicher Rücksprache nehmen.';
const x = (id, label, o = {}) => ({ id, label, s: label, n: {}, ...o });
export const SUPP_GROUPS = [
  ['Kraft & Muskelaufbau', [
    x('creatine', 'Kreatin'), x('protein', 'Proteinpulver', { hint: FOOD }), x('casein', 'Casein', { hint: FOOD }), x('gainer', 'Weight Gainer', { hint: FOOD }),
    x('eaa', 'EAA'), x('bcaa', 'BCAA'), x('leucine', 'Leucin'), x('hmb', 'HMB'), x('glutamine', 'Glutamin'),
    x('betaalanine', 'Beta-Alanin'), x('citrulline', 'Citrullin'), x('arginine', 'Arginin'), x('betaine', 'Betain'),
  ]],
  ['Vor dem Training & Fokus', [
    x('booster', 'Pre-Workout-Booster', { s: 'Pre-Workout', hint: 'Enthält oft viel Koffein – mit Kaffee und Energydrinks zusammenrechnen.' }),
    x('caffeine', 'Koffein', { hint: 'Laut EFSA sind für gesunde Erwachsene bis zu 400 mg am Tag unbedenklich, in Schwangerschaft und Stillzeit bis zu 200 mg.' }),
    x('taurine', 'Taurin'), x('tyrosine', 'Tyrosin'), x('theanine', 'L-Theanin'), x('carnitine', 'L-Carnitin'), x('greentea', 'Grüntee-Extrakt', { s: 'Grüntee' }),
  ]],
  ['Ausdauer', [
    x('electrolytes', 'Elektrolyte'), x('sodium', 'Salztabletten (Natrium)', { s: 'Salz\u00adtabletten' }), x('carbs', 'Kohlenhydratpulver', { s: 'Carb-Pulver', hint: FOOD }), x('gel', 'Energie-Gel', { hint: FOOD }),
    x('iso', 'Isotonisches Getränk', { s: 'Iso-Drink', hint: FOOD }), x('beetroot', 'Rote-Bete-Saft (Nitrat)', { s: 'Rote Bete' }), x('bicarb', 'Natriumbikarbonat', { s: 'Bikarbonat' }), x('cherry', 'Sauerkirsch-Extrakt', { s: 'Sauer\u00adkirsche' }),
  ]],
  ['Vitamine', [
    x('vitd', 'Vitamin D'), x('vitd3k2', 'Vitamin D3 + K2', { s: 'D3 + K2' }), x('vitk2', 'Vitamin K2'), x('vitc', 'Vitamin C'), x('vite', 'Vitamin E'), x('vitb12', 'Vitamin B12'), x('bcomplex', 'B-Komplex'), x('folate', 'Folsäure'), x('multi', 'Multivitamin', { s: 'Multi\u00advitamin' }),
  ]],
  ['Mineralstoffe', [
    x('magnesium', 'Magnesium'), x('zinc', 'Zink'), x('iron', 'Eisen', { hint: DOC }), x('calcium', 'Kalzium'), x('potassium', 'Kalium', { hint: DOC }), x('selenium', 'Selen'), x('iodine', 'Jod', { hint: 'Bei Schilddrüsenerkrankungen vorher ärztlich abklären.' }),
  ]],
  ['Regeneration & Gesundheit', [
    // Omega-3: 25 kcal ≈ 2,8 g Fett (9 kcal/g), vollständig ungesättigt
    x('omega3', 'Omega-3', { n: { kcal: 25, f: 25 / 9, good: 25 / 9 }, hint: 'Zählt mit 25 kcal und 2,8 g Fett zur Tagessumme.' }),
    x('collagen', 'Kollagen'), x('glucosamine', 'Glucosamin & Chondroitin', { s: 'Glucosamin' }), x('msm', 'MSM'), x('curcumin', 'Curcumin'), x('ashwagandha', 'Ashwagandha', { s: 'Ashwa\u00adgandha' }), x('rhodiola', 'Rhodiola'), x('glycine', 'Glycin'),
    x('melatonin', 'Melatonin'), x('q10', 'Coenzym Q10', { s: 'Q10' }), x('probiotics', 'Probiotika'), x('psyllium', 'Flohsamenschalen', { s: 'Floh\u00adsamen' }), x('greens', 'Greens-Pulver', { s: 'Greens' }),
  ]],
];
export const SUPP_ALL = SUPP_GROUPS.flatMap(g => g[1]);
/** Bisher fest eingestellte Supplemente – Standard, bis der Nutzer selbst auswählt */
export const SUPP_DEF = ['creatine', 'omega3', 'magnesium', 'zinc', 'vitd'];
