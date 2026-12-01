import type {Locale,Plan,WorkspaceData} from './model';
const dates = ['2026-11-03','2026-11-05','2026-11-10','2026-11-12','2026-11-17','2026-11-24','2026-12-01','2026-12-03','2026-12-08','2026-12-10','2026-12-15','2026-12-17'];
const algebra = [
 ['Сызықтық теңдеулер','Линейные уравнения','Linear equations'],
 ['Теңдеулер жүйесі','Системы уравнений','Systems of equations'],
 ['Квадрат теңдеулер','Квадратные уравнения','Quadratic equations'],
 ['Толымсыз квадрат теңдеулер','Неполные квадратные уравнения','Incomplete quadratics'],
 ['Квадрат теңдеудің түбірлері','Корни квадратного уравнения','Quadratic roots'],
 ['Виет теоремасы','Теорема Виета','Viète’s theorem'],
 ['Квадраттық функция','Квадратичная функция','Quadratic functions'],
 ['Парабола графигі','График параболы','Parabola graphs'],
 ['Мәтіндік есептер','Текстовые задачи','Word problems'],
 ['Функцияны зерттеу','Исследование функции','Function analysis'],
 ['Қорытынды қайталау','Итоговое повторение','Review'],
 ['Бөлімдік бағалау','Оценивание раздела','Assessment']
];
const python = [
 ['Алгоритмдер','Алгоритмы','Algorithms'],['Айнымалылар','Переменные','Variables'],['Деректер түрлері','Типы данных','Data types'],['Енгізу және шығару','Ввод и вывод','Input and output'],['Логикалық өрнектер','Логические выражения','Boolean expressions'],['Шартты операторлар','Условные операторы','Conditionals'],['Циклдер','Циклы','Loops'],['Тізімдер','Списки','Lists'],['Функциялар','Функции','Functions'],['Тестілеу','Тестирование','Testing'],algebra[10],algebra[11]
];
export function demo(kind:string,locale:Locale):WorkspaceData {
 const i={kk:0,ru:1,en:2}[locale];
 const subject=kind==='python'?['Информатика','Информатика','Computer science'][i]:['Алгебра','Алгебра','Algebra'][i];
 const topics=(kind==='python'?python:algebra).map((name,index)=>({id:'t'+index,title:name[i],section:subject,goals:name[i],hours:2,min:[5,6,7,9].includes(index)?1:2,priority:index===11?5:3,difficulty:3,deps:({5:['t4'],6:['t5'],7:['t6'],9:['t7'],11:['t9','t10']} as Record<number,string[]>)[index]||[],kind:index===11?'assessment':'lesson'}));
 const slotDates=dates.slice(7);
 const plan:Plan={subject,className:'8 «А»',term:'2',topics,dailyLimit:3,blocked:[],slots:slotDates.flatMap(date=>[{date,extra:false},{date,extra:false}]),lessons:topics.map((topic,index)=>({id:'l'+index,topic:topic.id,date:dates[index],hours:2,status:index<5?'done':index<7?'cancelled':'planned',fixed:index===11,reason:index===5?'weather':index===6?'event':undefined}))};
 const original={...plan,lessons:plan.lessons.map(l=>({...l,status:'planned' as const})),slots:dates.flatMap(date=>[{date,extra:false},{date,extra:false}])};
 return {plan,original,history:[],profile:{name:['Айдана Серікқызы','Айдана Сериковна','Aidana Serikkyzy'][i],school:['Демо мектеп','Демо-школа','Demo school'][i],subject,classes:plan.className,language:locale,year:'2026–2027'}};
}