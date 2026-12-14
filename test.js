const assert=require('node:assert/strict')
const Q=require('./parser')
function parse(raw,bank=[]){
 const rows=Q.split(raw).map(Q.parse)
 Q.check(rows,bank)
 return rows
}
const text='### **1. 哪一項是水果？**\n- **A.** 蘋果\n- **B.** 石頭\n**正確答案：** A\n**解析：** 蘋果是水果。\n知識領域：生活\n難度：簡單'
const [q]=parse(text)
assert.equal(q.status,'ok')
assert.equal(q.raw,text)
assert.equal(q.domain,'生活')
assert.equal(q.difficulty,'簡單')
assert.equal(q.explanation,'蘋果是水果。')
assert.equal(parse(text,[q])[0].status,'duplicate')
assert.equal(parse(text.replace('** A\n','** B\n'),[q])[0].status,'conflict')
assert.equal(parse('1、哪一項是水果？\nA) 石頭 B) 蘋果\n答案：B',[q])[0].status,'duplicate')
const mixed='## Q1 【複選題】請選質數\n(A) 2 （B）3 (C) 4\n**Answer:** B, A\nExplanation: 2 and 3 are prime.\n第2題 是非題 水是液體嗎？\n答案：\n否\n詳解：視溫度而定'
assert.deepEqual(parse(mixed).map(q=>[q.status,q.answer,q.type]),[['ok','AB','複選題'],['ok','否','是非題']])
for(const key of ['答案\n1. A 2. B','1、A\n2、B','Answer Key\nQ1: A\nQ2: B','答案與解析\n第1題 A\n解析：理由\n第2題 B']){
 const rows=parse('1、題一\nA) 甲 B) 乙\n2. 題二\nA) 丙 B) 丁\n'+key)
 assert.deepEqual(rows.map(q=>[q.answer,q.status]),[['A','ok'],['B','ok']])
}
assert.deepEqual(parse('1. test\nA. xx B. yy\n2. ???\n3. test2\nA. 1 B. 2\n答案: C\n4. test3\nA. a B. b\n答案:A\n答案:B').map(q=>q.status),['missing','invalid','invalid','conflict'])
const bulk=Array.from({length:650},(_,i)=>(i+1)+'. 問題'+i+'\nA. a B. b\n答案：B').join('\n')
assert.equal(parse(bulk).filter(q=>q.status==='ok').length,650)
console.log('Parser checks passed')

const [math]=parse('1. (-2)² 等於多少？\nA. -4 B. 4\n答案：B')
assert.equal(math.options.A,'-4')
assert.ok(math.stem.includes('²'))
const [row]=parse('第1題 水在標準大氣壓下的沸點為 100°C。\n(A) 正確 (B) 錯誤\n| 題號 | 答案 | 解析 |\n| --- | --- | --- |\n| 1 | A | 符合標準條件。 |')
assert.equal(row.type,'是非題')
assert.equal(row.answer,'A')
assert.equal(row.explanation,'符合標準條件。')
assert.ok(row.original.includes('| 1 | A |'))
assert.equal(parse('Q1. test\nA) 1 B) 2\n答案：1. B')[0].answer,'B')
console.log('Math and answer table checks passed')
const sections='一、模擬試題（共 2 題，單選題）\n1. 數學（第 1～2 題）\n1. 甲？\n(A) 一\n(B) 二\n2. 乙？\n(A) 三\n(B) 四\n二、2 題選擇題答案\nB\nA\n三、2 題完整詳解（逐項解析）\n1. 數學詳解\n第 1 題｜答案：B\n(A) 錯誤：理由一\n(B) 正確：理由二\n第 2 題｜答案：A\n(A) 正確：理由三\n(B) 錯誤：理由四'
const paired=parse(sections)
assert.deepEqual(paired.map(q=>[q.n,q.domain,q.status,q.answer,q.explanation.split('\n').length]),[[1,'數學','ok','B',2],[2,'數學','ok','A',2]])
assert.equal(parse(sections.replace('｜答案：B','｜答案：A'))[0].status,'conflict')
assert.equal(parse(sections.replace('\nB\nA\n','\nA\n')).at(-1).status,'invalid')
assert.equal(parse(paired[0].raw)[0].explanation,paired[0].explanation)
console.log('Separate answer and explanation sections passed')
