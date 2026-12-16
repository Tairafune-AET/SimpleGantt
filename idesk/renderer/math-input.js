// Generated from core/math-input.ts
(function(){"use strict";

/** Correct common TeX entry forms without changing multiplication semantics. */
function normalizeMathInput(raw        )         {
  const text=raw.replace(/(?:\\+|¥|＼)\*/g,'\\cdot ').replace(/(?<!\\)\*/g,'\\cdot ');
  function endGroup(start        , open        , close        ) {
    let depth=0;
    for(let i=start;i<text.length;i++){
      if(text[i]==='\\'&&['{','}'].includes(text[i+1])){i++;continue;}
      if(text[i]===open)depth++;
      if(text[i]===close&&--depth===0)return i;
    }
    return -1;
  }
  let result='',i=0;
  while(i<text.length){
    if(!text.startsWith('\\sqrt',i)||/[A-Za-z]/.test(text[i+5]||'')){result+=text[i++];continue;}
    const command=i;let next=i+5;while(/\s/.test(text[next]||'')&&next<text.length)next++;
    if(text[next]==='('){
      const end=endGroup(next,'(',')');
      if(end>=0){result+='\\sqrt{'+normalizeMathInput(text.slice(next+1,end))+'}';i=end+1;continue;}
    }
    if(text.startsWith('\\frac',next)){
      let first=next+5;while(/\s/.test(text[first]||'')&&first<text.length)first++;
      if(text[first]==='{'){
        const a=endGroup(first,'{','}');let second=a+1;while(/\s/.test(text[second]||'')&&second<text.length)second++;
        if(a>=0&&text[second]==='{'){
          const b=endGroup(second,'{','}');
          if(b>=0){result+='\\sqrt{'+normalizeMathInput(text.slice(next,b+1))+'}';i=b+1;continue;}
        }
      }
    }
    const atom=text.slice(next).match(/^(?:[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z][A-Za-z0-9_]*|\\(?:pi|alpha|beta|gamma|omega|theta)\b)/);
    if(atom){result+='\\sqrt{'+atom[0]+'}';i=next+atom[0].length;continue;}
    result+=text.slice(command,next);i=next;
  }
  return result;
}

function typesetMathInput(raw        )         {
  // Literal particle names may contain stars; they are not multiplication.
  const literals         =[];
  let marker='IDESKLITERAL';while(raw.includes(marker))marker+='X';
  const masked=raw.replace(/\\(?:text|operatorname)\{(?:[^{}]|\{[^{}]*\})*\}/g,value=>{literals.push(value);return marker+(literals.length-1)+'END';});
  const text=normalizeMathInput(masked).replace(new RegExp(marker+'(\\d+)END','g'),(_,i)=>literals[Number(i)]),protectedPositions=new Set        (),pairs=new Set        (),stack         =[];
  const controls=/\\(?:left|right|big|Big|bigl|bigr|Bigl|Bigr|biggl|biggr|Biggl|Biggr)\s*([()])/g;
  for(const match of text.matchAll(controls))protectedPositions.add(match.index +match[0].length-1);
  // Leave text-mode arguments alone; their parentheses are ordinary punctuation.
  const literalPositions=new Set        ();
  for(const match of text.matchAll(/\\(?:text|operatorname)\{/g)){
    let depth=1;
    for(let i=match.index +match[0].length;i<text.length&&depth;i++){
      literalPositions.add(i);if(text[i]==='{')depth++;if(text[i]==='}')depth--;
    }
  }
  for(let i=0;i<text.length;i++){
    if(literalPositions.has(i)||text[i-1]==='\\')continue;
    if(text[i]==='(')stack.push(i);
    if(text[i]===')'&&stack.length){pairs.add(stack.pop() );pairs.add(i);}
  }
  return text.split('').map((char,i)=>pairs.has(i)&&!protectedPositions.has(i)?(char==='('?'\\left(':'\\right)'):char).join('');
}

window.iDeskMathInput={normalize:normalizeMathInput,typeset:typesetMathInput};
})();
