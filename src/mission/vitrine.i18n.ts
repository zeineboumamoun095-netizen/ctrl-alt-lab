import { registerPackText } from './localize';
import { vitrinePack } from './vitrine';

/** Textes anglais et arabes du pack « Gardien de vitrine » (le français est dans vitrine.ts). */
registerPackText(vitrinePack, {
  en: {
    meta: {
      objectName: 'Display-Case Guardian',
      tagline: 'Conservation beacon · room 3, case 07',
      pitch:
        'The museum lacks a guardian that sees what the eye cannot: the light dose, the heat and the dry air that slowly damage a fragile piece. The Display-Case Guardian measures them continuously, alerts at the right moment and lets you compare two decisions before choosing.',
    },
    world: {
      lux: { label: 'Illuminance on the piece' },
      temp: { label: 'Temperature in the case' },
      hum: { label: 'Relative humidity' },
      dose: { label: 'Daily light dose' },
    },
    sensors: {
      lux: { label: 'Light' },
      dose: { label: 'Daily dose' },
      temp: { label: 'Temperature' },
      hum: { label: 'Humidity' },
    },
    causes: {
      sun: { label: 'Sunbeam', hint: 'The sun moves: a beam comes through the skylight and slowly slides toward the case.' },
      crowd: { label: 'School group', hint: 'Thirty pupils crowd around the case: their breath makes the air damper and warmer.' },
      fault: { label: 'Light meter fault', hint: 'The light sensor drifts and adds 190 lx. Will the Guardian realise the piece is not really lit?' },
    },
    actions: {
      blind: { label: 'Close the skylight blind', hint: 'Cuts the sun for the whole room, but the motorised blind takes 3 minutes to come down, and the room goes dim.' },
      cover: { label: 'Close the case shutter', hint: 'Immediate: no more light on the piece. But nobody can see it any more.' },
      dim: { label: 'Dim the spotlights to 20 lx', hint: 'Immediate, and the piece stays visible but hard to read. Does not stop the sun.' },
      limit: { label: 'Restrict access to the room', hint: 'The group leaves and entries are filtered: the air settles, but visitors wait outside.' },
    },
    costs: {
      hidden: { label: 'Piece hidden from the public' },
      gloom: { label: 'Visit in dim light' },
      queue: { label: 'Visitors waiting' },
    },
    rules: {
      'lux-rise': { title: 'Light is rising fast', message: 'More than 40 lx per minute: a sunbeam is approaching the piece.' },
      'lux-high': { title: 'Too much light on the piece', message: 'More than 120 lx on paper meant for 50 lx: fading speeds up.' },
      'sun-direct': { title: 'Direct sun on the piece', message: 'More than 250 lx, five times the limit: every minute leaves an irreversible mark. Without an answer within 3 min, the Guardian will close the shutter itself.' },
      'dose-budget': { title: 'Daily light budget exceeded', message: 'The piece has received more than 500 lx·h today: beyond that, it ages faster than planned.' },
      warm: { title: 'Case too warm', message: 'Above 24 °C in the case: the paper dries out.' },
      dry: { title: 'Air too dry in the case', message: 'Below 42 % humidity: the paper shrinks and may cockle.' },
      damp: { title: 'Air too humid', message: 'Above 57 % humidity: risk of mould and stains.' },
      'damp-crit': { title: 'Dangerous humidity', message: 'Above 62 %: mould can grow within a few days.' },
    },
    kpis: {
      ttc: { label: 'Turns critical' },
      tic: { label: 'Time in critical state' },
      dose: { label: 'Light dose received (day)' },
      luxmax: { label: 'Peak illuminance' },
      hidden: { label: 'Piece hidden from the public' },
      gloom: { label: 'Visit in dim light' },
      queue: { label: 'Visitors waiting' },
      bat: { label: 'Guardian battery' },
    },
    guide: [
      'The Guardian watches over case 07. Its four readings arrive here by radio, every minute.',
      'Trigger a danger: “Simulate an overshoot” sends 340 lx onto the piece at once.',
      'The Guardian raises the alarm: red light, sound signal, one message every 5 s. It will ask you what to do…',
      'Shutter, blind or spotlights? Before choosing, compare: “Compare two futures”.',
      'Same moment, same randomness: only the decision changes. Apply a future. Without an answer for 3 min, the Guardian closes the shutter itself.',
      'Bonus: “Light meter fault”. Will the Guardian realise its own sensor is lying?',
      'Drag the timeline to go back in time and replay another decision.',
    ],
    overshoot: {
      label: 'direct sun, 340 lx on the piece',
      hint: 'Brings 340 lx onto the piece at once (critical threshold: 250 lx) to see the Guardian react.',
    },
  },

  ar: {
    meta: {
      objectName: 'حارس خزانة العرض',
      tagline: 'منارة صون · القاعة 3، الخزانة 07',
      pitch:
        'ينقص المتحفَ حارسٌ يرى ما لا تراه العين: جرعة الضوء والحرارة والهواء الجاف التي تُتلف القطعة الهشة ببطء. يقيسها حارس خزانة العرض باستمرار، وينبّه في الوقت المناسب، ويتيح المقارنة بين قرارين قبل الاختيار.',
    },
    world: {
      lux: { label: 'شدة الإضاءة على القطعة' },
      temp: { label: 'الحرارة داخل الخزانة' },
      hum: { label: 'الرطوبة النسبية' },
      dose: { label: 'جرعة الضوء اليومية' },
    },
    sensors: {
      lux: { label: 'الضوء' },
      dose: { label: 'جرعة اليوم' },
      temp: { label: 'الحرارة' },
      hum: { label: 'الرطوبة' },
    },
    causes: {
      sun: { label: 'شعاع شمس', hint: 'الشمس تدور: شعاع يعبر السقف الزجاجي وينزلق ببطء نحو الخزانة.' },
      crowd: { label: 'مجموعة مدرسية', hint: 'ثلاثون تلميذًا يتزاحمون حول الخزانة: أنفاسهم ترفع رطوبة الهواء وحرارته.' },
      fault: { label: 'عطل مقياس الضوء', hint: 'مستشعر الضوء يختل ويضيف 190 لكس. هل سيدرك الحارس أن القطعة ليست مضاءة فعلًا؟' },
    },
    actions: {
      blind: { label: 'إغلاق ستارة السقف الزجاجي', hint: 'يحجب الشمس عن القاعة كلها، لكن الستارة الآلية تحتاج 3 دقائق لتنزل، وتصبح القاعة شبه مظلمة.' },
      cover: { label: 'إغلاق مصراع الخزانة', hint: 'فوري: لا ضوء على القطعة بعد الآن. لكن لا أحد يستطيع رؤيتها.' },
      dim: { label: 'خفض الأضواء إلى 20 لكس', hint: 'فوري، وتبقى القطعة مرئية لكن قراءتها صعبة. لا يوقف الشمس.' },
      limit: { label: 'تقييد الدخول إلى القاعة', hint: 'تخرج المجموعة ويُنظَّم الدخول: يستقر الهواء، لكن الزوار ينتظرون في الخارج.' },
    },
    costs: {
      hidden: { label: 'القطعة محجوبة عن الجمهور' },
      gloom: { label: 'زيارة في إضاءة خافتة' },
      queue: { label: 'زوار في الانتظار' },
    },
    rules: {
      'lux-rise': { title: 'الضوء يرتفع بسرعة', message: 'أكثر من 40 لكس في الدقيقة: شعاع شمس يقترب من القطعة.' },
      'lux-high': { title: 'ضوء زائد على القطعة', message: 'أكثر من 120 لكس على ورق مُعدّ لـ 50 لكس: يتسارع بهتان الألوان.' },
      'sun-direct': { title: 'شمس مباشرة على القطعة', message: 'أكثر من 250 لكس، أي خمسة أضعاف الحد: كل دقيقة تترك أثرًا لا رجعة فيه. إن لم يأتِ ردّ خلال 3 دقائق، سيغلق الحارس المصراع بنفسه.' },
      'dose-budget': { title: 'تجاوز ميزانية الضوء اليومية', message: 'تلقت القطعة أكثر من 500 لكس·ساعة اليوم: بعد ذلك تشيخ أسرع من المتوقع.' },
      warm: { title: 'الخزانة دافئة جدًا', message: 'أكثر من 24 °م داخل الخزانة: الورق يجف.' },
      dry: { title: 'هواء جاف جدًا في الخزانة', message: 'رطوبة أقل من 42 %: الورق ينكمش وقد يتموّج.' },
      damp: { title: 'هواء رطب جدًا', message: 'رطوبة أكثر من 57 %: خطر العفن والبقع.' },
      'damp-crit': { title: 'رطوبة خطيرة', message: 'أكثر من 62 %: قد ينمو العفن خلال أيام قليلة.' },
    },
    kpis: {
      ttc: { label: 'الوصول إلى الحالة الحرجة' },
      tic: { label: 'المدة في الحالة الحرجة' },
      dose: { label: 'جرعة الضوء المتلقاة (اليوم)' },
      luxmax: { label: 'أقصى شدة إضاءة' },
      hidden: { label: 'القطعة محجوبة عن الجمهور' },
      gloom: { label: 'زيارة في إضاءة خافتة' },
      queue: { label: 'زوار في الانتظار' },
      bat: { label: 'بطارية الحارس' },
    },
    guide: [
      'يحرس الحارس الخزانة 07. تصل قياساته الأربعة إلى هنا لاسلكيًا كل دقيقة.',
      'أطلق خطرًا: «محاكاة تجاوز العتبة» يرسل 340 لكس دفعة واحدة على القطعة.',
      'الحارس يطلق الإنذار: ضوء أحمر، إشارة صوتية، رسالة كل 5 ثوانٍ. سيسألك ماذا تفعل…',
      'المصراع أم الستارة أم الأضواء؟ قبل الاختيار، قارن: «قارن بين مستقبلين».',
      'نفس اللحظة ونفس العشوائية: القرار وحده يتغير. طبّق أحد المستقبلين. إن لم تردّ خلال 3 دقائق، يغلق الحارس المصراع بنفسه.',
      'إضافة: «عطل مقياس الضوء». هل سيدرك الحارس أن مستشعره هو الذي يكذب؟',
      'اسحب الخط الزمني للعودة بالزمن وتجربة قرار آخر.',
    ],
    overshoot: {
      label: 'شمس مباشرة، 340 لكس على القطعة',
      hint: 'يرسل فورًا 340 لكس على القطعة (العتبة الحرجة: 250 لكس) لترى كيف يتفاعل الحارس.',
    },
  },
});
