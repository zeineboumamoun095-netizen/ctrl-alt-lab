/**
 * Langue de l'interface : français (par défaut), anglais, arabe (de droite à gauche).
 * Le moteur reste déterministe : seuls les textes changent, jamais les nombres.
 */
export type Lang = 'fr' | 'en' | 'ar';
export const LANGS: Lang[] = ['fr', 'en', 'ar'];

let current: Lang = 'fr';

export function getLang(): Lang {
  return current;
}

export function setLang(l: string | null | undefined): Lang {
  current = (LANGS as string[]).includes(l ?? '') ? (l as Lang) : 'fr';
  return current;
}

export function isRtl(l: Lang = current) {
  return l === 'ar';
}

/** Locale des nombres : virgule décimale en français et en arabe (usage maghrébin), point en anglais. */
export function numberLocale() {
  return current === 'en' ? 'en-US' : 'fr-FR';
}

type Dict = Record<string, string>;

const fr: Dict = {
  // Niveaux
  'lvl.normal': 'Normal', 'lvl.incident': 'Vigilance', 'lvl.critical': 'Danger', 'lvl.recover': 'Récupération',
  // En-tête du composant
  'brand': 'Et si ?', 'levelAria': 'État de l’objet', 'sim': 'SIMULÉ',
  'simTitle': 'Toutes les mesures affichées sont simulées : aucun matériel n’est connecté.',
  'clockAria': 'Temps simulé', 'speedAria': 'Vitesse de la simulation', 'speedX': 'Vitesse fois {n}',
  'guide': 'Guide', 'guideTitle': 'Comment tester, pas à pas', 'reset': 'Recommencer',
  'play': 'Reprendre', 'pause': 'Pause',
  'soundOnAria': 'Couper le son des alertes', 'soundOffAria': 'Activer le son des alertes',
  'soundOnTitle': 'Son des alertes activé', 'soundOffTitle': 'Son des alertes coupé',
  // Palette
  'paletteAria': 'Perturbations à poser dans la scène', 'perturb': 'Perturber', 'testThreshold': 'Tester le seuil',
  'overshoot': 'Simuler un dépassement',
  // Scène
  'stageAria': 'Scène du jumeau numérique', 'viewAria': 'Représentation de l’objet',
  'loading3d': 'Chargement de la 3D…', 'webglNA': 'WebGL indisponible sur cet appareil',
  'no3d': 'La vue 3D n’est pas disponible sur cet appareil : affichage en 2D.',
  'no3dLite': 'WebGL refusé par ce navigateur ({r}) : 3D simplifiée, sans accélération graphique.',
  // Colonne latérale
  'situation': 'Situation', 'act': 'Agir', 'measures': 'Mesures reçues par radio',
  'raw': 'Dernier message radio (format MQTT)', 'noMsg': 'Aucun message reçu pour l’instant.', 'log': 'Journal',
  'calm': 'Tout est normal. Perturbe l’environnement pour voir l’objet réagir.',
  'advised': 'Conseillé : {a}', 'running': 'en cours', 'starting': 'démarrage…', 'stop': 'Arrêter',
  // Frise
  'timeline': 'Frise du temps', 'timelineHint': 'Fais glisser pour revenir en arrière et rejouer une décision',
  'scrubAria': 'Remonter le temps',
  // Annonces
  'ann.overshoot': 'Dépassement simulé : {label}.', 'ann.reflex': 'Réflexe automatique de l’objet : {a}.',
  'ann.decision': 'Décision à prendre : {t}. Le temps ralentit.', 'ann.alert': '{lvl} : {t}. {m}',
  // Guide
  'g.k': 'Comment tester', 'g.step': 'Étape {i} sur {n}', 'g.next': 'Suivant', 'g.skip': 'Passer', 'g.done': 'Terminer',
  // Décision
  'd.eyebrow': 'Moment de bascule · le temps ralentit', 'd.advice': 'Conseil de l’objet :', 'd.vs': 'CONTRE',
  'd.optA': 'Décision du futur A', 'd.optB': 'Décision du futur B', 'd.compare': 'Et si… ? Comparer deux futurs',
  'd.later': 'Plus tard',
  // Futurs
  'f.title': 'Et si… ? Deux futurs à partir de {t}', 'f.sub': '{v} sur les {d} à venir. Le présent est en pause.',
  'f.back': 'Revenir', 'f.a': 'FUTUR A', 'f.b': 'FUTUR B', 'f.aria': 'Évolution de {v} si : {a}',
  'f.bilan': 'Bilan sur {d}', 'f.best': '(meilleur sur ce critère)',
  'f.foot': 'Mêmes conditions de départ, même hasard : seule la décision change. ● = meilleur sur ce critère. Pas de verdict automatique : chaque option a un coût, à toi de trancher.',
  'f.applyA': 'Appliquer A : {a}', 'f.applyB': 'Appliquer B : {a}',
  'k.never': 'jamais', 'k.after': 'après {d}', 'k.none': 'aucun',
  // Formats
  'u.s': 's', 'u.min': 'min', 'u.h': 'h', 'day': 'J+', 'now': 'maintenant',
  // Vues
  'v.aria2d': 'Jumeau numérique : {n}', 'v.aria3d': 'Jumeau numérique en 3D : {n}. Fais glisser pour tourner autour.',
  'v.remove': 'Retirer la perturbation « {l} »', 'v.tapRemove': 'toucher pour retirer', 'v.removeShort': 'retirer',
  'v.suspect': 'SUSPECT ?', 'v.lost': 'paquet perdu', 'v.print': 'Tirage original · vitrine 07',
  // Moteur
  'e.wait': 'Attendre', 'e.waitHint': 'Ne rien faire pour l’instant et laisser la situation évoluer.',
  'e.recal': 'Recalibrer le capteur {s}', 'e.recalHint': 'Remet le capteur à zéro. Si c’était une panne, les mesures redeviennent fiables.',
  'e.suspect': 'Capteur {s} suspect',
  'e.frozen': 'Valeur figée depuis {n} s alors qu’un capteur réel varie toujours un peu',
  'e.jump': 'Saut de {v} {u} en 2 s, physiquement impossible',
  'e.peersCalm': '{r}. Les autres capteurs sont calmes : panne capteur probable, pas un vrai danger.',
  'e.peersMove': '{r}. D’autres mesures bougent aussi : à vérifier sur place.',
  // Journal
  'l.alert': '{t} : {m}', 'l.clear': 'Fin d’alerte : {t}', 'l.decision': 'Décision demandée : {t}',
  'l.cause': 'Perturbation : {c}', 'l.causeOff': 'Perturbation supprimée : {c}',
  'l.scheduled': 'Action lancée : {a} (effet différé)', 'l.action': 'Action : {a}', 'l.cancel': 'Action arrêtée : {a}',
  'l.auto': 'Réflexe automatique : {a} (aucune réponse depuis {n} min)', 'l.overshoot': 'Dépassement simulé : {c}',
  'l.rewind': 'Retour dans le temps : reprise à {n} s',
};

const en: Dict = {
  'lvl.normal': 'Normal', 'lvl.incident': 'Watch', 'lvl.critical': 'Danger', 'lvl.recover': 'Recovering',
  'brand': 'What if?', 'levelAria': 'Device status', 'sim': 'SIMULATED',
  'simTitle': 'Every reading shown is simulated: no hardware is connected.',
  'clockAria': 'Simulated time', 'speedAria': 'Simulation speed', 'speedX': 'Speed times {n}',
  'guide': 'Guide', 'guideTitle': 'How to test it, step by step', 'reset': 'Restart',
  'play': 'Resume', 'pause': 'Pause',
  'soundOnAria': 'Mute alert sounds', 'soundOffAria': 'Turn alert sounds on',
  'soundOnTitle': 'Alert sounds on', 'soundOffTitle': 'Alert sounds muted',
  'paletteAria': 'Disturbances to drop into the scene', 'perturb': 'Disturb', 'testThreshold': 'Test the threshold',
  'overshoot': 'Simulate an overshoot',
  'stageAria': 'Digital twin scene', 'viewAria': 'Device view',
  'loading3d': 'Loading 3D…', 'webglNA': 'WebGL is not available on this device',
  'no3d': 'The 3D view is not available on this device: showing 2D.',
  'no3dLite': 'WebGL refused by this browser ({r}): simplified 3D, without graphics acceleration.',
  'situation': 'Situation', 'act': 'Act', 'measures': 'Readings received by radio',
  'raw': 'Last radio message (MQTT format)', 'noMsg': 'No message received yet.', 'log': 'Log',
  'calm': 'All is normal. Disturb the environment to see the device react.',
  'advised': 'Advised: {a}', 'running': 'running', 'starting': 'starting…', 'stop': 'Stop',
  'timeline': 'Timeline', 'timelineHint': 'Drag to go back in time and replay a decision',
  'scrubAria': 'Go back in time',
  'ann.overshoot': 'Simulated overshoot: {label}.', 'ann.reflex': 'Automatic reflex of the device: {a}.',
  'ann.decision': 'Decision needed: {t}. Time slows down.', 'ann.alert': '{lvl}: {t}. {m}',
  'g.k': 'How to test', 'g.step': 'Step {i} of {n}', 'g.next': 'Next', 'g.skip': 'Skip', 'g.done': 'Finish',
  'd.eyebrow': 'Tipping point · time slows down', 'd.advice': 'The device advises:', 'd.vs': 'VERSUS',
  'd.optA': 'Decision for future A', 'd.optB': 'Decision for future B', 'd.compare': 'What if…? Compare two futures',
  'd.later': 'Later',
  'f.title': 'What if…? Two futures from {t}', 'f.sub': '{v} over the next {d}. The present is paused.',
  'f.back': 'Back', 'f.a': 'FUTURE A', 'f.b': 'FUTURE B', 'f.aria': '{v} over time if: {a}',
  'f.bilan': 'Outcome over {d}', 'f.best': '(best on this criterion)',
  'f.foot': 'Same starting point, same randomness: only the decision changes. ● = best on this criterion. No automatic verdict: every option has a cost, the call is yours.',
  'f.applyA': 'Apply A: {a}', 'f.applyB': 'Apply B: {a}',
  'k.never': 'never', 'k.after': 'after {d}', 'k.none': 'none',
  'u.s': 's', 'u.min': 'min', 'u.h': 'h', 'day': 'D+', 'now': 'now',
  'v.aria2d': 'Digital twin: {n}', 'v.aria3d': '3D digital twin: {n}. Drag to orbit around it.',
  'v.remove': 'Remove the disturbance “{l}”', 'v.tapRemove': 'tap to remove', 'v.removeShort': 'remove',
  'v.suspect': 'SUSPECT?', 'v.lost': 'packet lost', 'v.print': 'Original print · case 07',
  'e.wait': 'Wait', 'e.waitHint': 'Do nothing for now and let the situation evolve.',
  'e.recal': 'Recalibrate the {s} sensor', 'e.recalHint': 'Resets the sensor. If it was a fault, readings become reliable again.',
  'e.suspect': 'Suspect {s} sensor',
  'e.frozen': 'Value frozen for {n} s, while a real sensor always varies a little',
  'e.jump': 'Jump of {v} {u} in 2 s, physically impossible',
  'e.peersCalm': '{r}. The other sensors are calm: probably a sensor fault, not a real danger.',
  'e.peersMove': '{r}. Other readings are moving too: check on site.',
  'l.alert': '{t}: {m}', 'l.clear': 'Alert over: {t}', 'l.decision': 'Decision requested: {t}',
  'l.cause': 'Disturbance: {c}', 'l.causeOff': 'Disturbance removed: {c}',
  'l.scheduled': 'Action started: {a} (delayed effect)', 'l.action': 'Action: {a}', 'l.cancel': 'Action stopped: {a}',
  'l.auto': 'Automatic reflex: {a} (no answer for {n} min)', 'l.overshoot': 'Simulated overshoot: {c}',
  'l.rewind': 'Back in time: resuming at {n} s',
};

const ar: Dict = {
  'lvl.normal': 'عادي', 'lvl.incident': 'يقظة', 'lvl.critical': 'خطر', 'lvl.recover': 'تعافٍ',
  'brand': 'ماذا لو؟', 'levelAria': 'حالة الجهاز', 'sim': 'محاكاة',
  'simTitle': 'كل القياسات المعروضة محاكاة: لا يوجد أي جهاز حقيقي متصل.',
  'clockAria': 'الزمن المحاكى', 'speedAria': 'سرعة المحاكاة', 'speedX': 'السرعة ×{n}',
  'guide': 'الدليل', 'guideTitle': 'طريقة التجربة خطوة بخطوة', 'reset': 'إعادة البدء',
  'play': 'استئناف', 'pause': 'إيقاف مؤقت',
  'soundOnAria': 'كتم صوت التنبيهات', 'soundOffAria': 'تشغيل صوت التنبيهات',
  'soundOnTitle': 'صوت التنبيهات مفعّل', 'soundOffTitle': 'صوت التنبيهات مكتوم',
  'paletteAria': 'اضطرابات يمكن إضافتها إلى المشهد', 'perturb': 'اضطرابات', 'testThreshold': 'اختبار العتبة',
  'overshoot': 'محاكاة تجاوز العتبة',
  'stageAria': 'مشهد التوأم الرقمي', 'viewAria': 'طريقة عرض الجهاز',
  'loading3d': 'جارٍ تحميل العرض ثلاثي الأبعاد…', 'webglNA': 'تقنية WebGL غير متاحة على هذا الجهاز',
  'no3d': 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز: يُعرض المشهد ثنائي الأبعاد.',
  'no3dLite': 'رفض هذا المتصفح تقنية WebGL ‏({r}): عرض ثلاثي الأبعاد مبسّط دون تسريع رسومي.',
  'situation': 'الوضع', 'act': 'التصرف', 'measures': 'القياسات المستقبَلة لاسلكيًا',
  'raw': 'آخر رسالة لاسلكية (بصيغة MQTT)', 'noMsg': 'لم تصل أي رسالة بعد.', 'log': 'السجل',
  'calm': 'كل شيء عادي. أضف اضطرابًا إلى البيئة لترى كيف يتفاعل الجهاز.',
  'advised': 'المقترح: {a}', 'running': 'قيد التنفيذ', 'starting': 'جارٍ البدء…', 'stop': 'إيقاف',
  'timeline': 'الخط الزمني', 'timelineHint': 'اسحب للعودة بالزمن وإعادة تجربة قرار',
  'scrubAria': 'العودة بالزمن',
  'ann.overshoot': 'تجاوز محاكى: {label}.', 'ann.reflex': 'ردّ فعل تلقائي من الجهاز: {a}.',
  'ann.decision': 'قرار مطلوب: {t}. الزمن يتباطأ.', 'ann.alert': '{lvl}: {t}. {m}',
  'g.k': 'طريقة التجربة', 'g.step': 'الخطوة {i} من {n}', 'g.next': 'التالي', 'g.skip': 'تخطٍّ', 'g.done': 'إنهاء',
  'd.eyebrow': 'لحظة الحسم · الزمن يتباطأ', 'd.advice': 'نصيحة الجهاز:', 'd.vs': 'مقابل',
  'd.optA': 'قرار المستقبل أ', 'd.optB': 'قرار المستقبل ب', 'd.compare': 'ماذا لو…؟ قارن بين مستقبلين',
  'd.later': 'لاحقًا',
  'f.title': 'ماذا لو…؟ مستقبلان انطلاقًا من {t}', 'f.sub': '{v} خلال {d} القادمة. الحاضر متوقف مؤقتًا.',
  'f.back': 'رجوع', 'f.a': 'المستقبل أ', 'f.b': 'المستقبل ب', 'f.aria': 'تطور {v} في حال: {a}',
  'f.bilan': 'الحصيلة خلال {d}', 'f.best': '(الأفضل في هذا المعيار)',
  'f.foot': 'نفس ظروف البداية ونفس العشوائية: القرار وحده يتغير. ● = الأفضل في هذا المعيار. لا حكم تلقائي: لكل خيار ثمن، والقرار لك.',
  'f.applyA': 'تطبيق أ: {a}', 'f.applyB': 'تطبيق ب: {a}',
  'k.never': 'أبدًا', 'k.after': 'بعد {d}', 'k.none': 'لا شيء',
  'u.s': 'ث', 'u.min': 'د', 'u.h': 'س', 'day': 'ي+', 'now': 'الآن',
  'v.aria2d': 'التوأم الرقمي: {n}', 'v.aria3d': 'التوأم الرقمي ثلاثي الأبعاد: {n}. اسحب للدوران حوله.',
  'v.remove': 'إزالة الاضطراب «{l}»', 'v.tapRemove': 'المس للإزالة', 'v.removeShort': 'إزالة',
  'v.suspect': 'مشبوه؟', 'v.lost': 'حزمة مفقودة', 'v.print': 'طبعة أصلية · الخزانة 07',
  'e.wait': 'الانتظار', 'e.waitHint': 'عدم فعل أي شيء الآن وترك الوضع يتطور.',
  'e.recal': 'إعادة معايرة مستشعر {s}', 'e.recalHint': 'يعيد ضبط المستشعر. إن كان عطلًا، تعود القياسات موثوقة.',
  'e.suspect': 'مستشعر {s} مشبوه',
  'e.frozen': 'قيمة ثابتة منذ {n} ث، بينما يتغير المستشعر الحقيقي دائمًا قليلًا',
  'e.jump': 'قفزة بمقدار {v} {u} في ثانيتين، وهذا مستحيل فيزيائيًا',
  'e.peersCalm': '{r}. المستشعرات الأخرى هادئة: على الأرجح عطل في المستشعر وليس خطرًا حقيقيًا.',
  'e.peersMove': '{r}. قياسات أخرى تتحرك أيضًا: يجب التحقق في المكان.',
  'l.alert': '{t}: {m}', 'l.clear': 'انتهاء التنبيه: {t}', 'l.decision': 'قرار مطلوب: {t}',
  'l.cause': 'اضطراب: {c}', 'l.causeOff': 'إزالة اضطراب: {c}',
  'l.scheduled': 'بدء إجراء: {a} (أثر مؤجل)', 'l.action': 'إجراء: {a}', 'l.cancel': 'إيقاف إجراء: {a}',
  'l.auto': 'ردّ فعل تلقائي: {a} (لا ردّ منذ {n} د)', 'l.overshoot': 'تجاوز محاكى: {c}',
  'l.rewind': 'عودة بالزمن: الاستئناف عند {n} ث',
};

const DICTS: Record<Lang, Dict> = { fr, en, ar };

/** Texte traduit ; `{nom}` est remplacé par vars.nom. Clé inconnue : le français, sinon la clé elle-même. */
export function tr(key: string, vars?: Record<string, string | number>): string {
  let s = DICTS[current][key] ?? fr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
