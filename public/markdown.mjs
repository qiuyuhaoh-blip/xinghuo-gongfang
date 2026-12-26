// A deliberately small, dependency-free renderer for local and model reports.
// Raw HTML, embeds, images, attributes and arbitrary URL schemes are not enabled.
function escape(value) {
  return value.replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
}

// The local analyzer uses numeric entities for visible Markdown punctuation.
// Decode only as text, and always escape again before adding to an HTML string.
function literal(value) {
  return escape(value.replace(/&#(\d{1,3});/g, (whole,n) =>
    Number(n) >= 32 && Number(n) <= 126 ? String.fromCharCode(Number(n)) : whole));
}

function link(text, raw) {
  if (!/^https?:\/\/[^\s<>"'\\\u0000-\u001f\u007f]+$/i.test(raw)) return text;
  try {
    const url = new URL(raw.replace(/&amp;/g,'&'));
    if (url.username || url.password || !['https:','http:'].includes(url.protocol)) return text;
    return '<a href="'+escape(url.href)+'" target="_blank" rel="noopener noreferrer">'+text+'</a>';
  } catch {
    return text;
  }
}

function inline(value, depth = 0, allowLinks = true) {
  if (depth >= 4) return literal(value);
  // Bounded match lengths also keep malformed reports from blocking the UI.
  const token = /\\([\\`*_[\]|<>])|`([^`\n]{1,6000})`|(!?)\[([^\]\n]{0,1000})\]\(((?:[^()\n]|\([^()\n]{0,150}\)){0,3000})\)|<(https?:\/\/[^\s<>]{1,3000})>|(\*\*|__)(?=\S)(.{1,2000}?\S|\S)\7|(?<![\p{L}\p{N}])([*_])(?=\S)([^*_\n]{1,1000}?)\9(?![\p{L}\p{N}])/gu;
  let pos=0, html='';
  for(const m of value.matchAll(token)){
    html+=literal(value.slice(pos,m.index));
    if(m[1]!=null)html+=escape(m[1]);
    else if(m[2]!=null)html+='<code>'+escape(m[2])+'</code>';
    else if(m[3]!=null){
      const label=m[4]||'链接';
      if(m[3]==='!')html+=literal(m[4]||'图片');
      else {
        const text=inline(label,depth+1,false);
        html+=allowLinks?link(text,m[5]):text;
      }
    } else if(m[6]!=null)html+=allowLinks?link(literal(m[6]),m[6]):literal(m[6]);
    else if(m[7]!=null)html+='<strong>'+inline(m[8],depth+1,allowLinks)+'</strong>';
    else html+='<em>'+inline(m[10],depth+1,allowLinks)+'</em>';
    pos=m.index+m[0].length;
  }
  return html+literal(value.slice(pos));
}

function cells(line) {
  const s=line.trim().replace(/^\|/,'').replace(/(?<!\\)\|$/,'');
  const result=[];
  let quoted=false, start=0;
  for(let i=0;i<s.length;i++){
    if(s[i]==='\\'){i++; continue}
    if(s[i]==='`'){quoted=!quoted;continue}
    if(!quoted && s[i]==='|'){result.push(s.slice(start,i).trim());start=i+1}
  }
  result.push(s.slice(start).trim());
  return result;
}
function startsTable(lines,i) {
  const a=lines[i], b=lines[i+1];
  if(!a?.includes('|')||!b?.includes('|')||!/^[:\s|\-]+$/.test(b))return false;
  const dividers=cells(b);
  return dividers.every(v=>/^:?-{3,}:?$/.test(v)) && cells(a).length===dividers.length;
}
function tableRow(items,tag) {
  return '<tr>'+items.map(s=>'<'+tag+'>'+inline(s)+'</'+tag+'>').join('')+'</tr>';
}
const listItem=/^( {0,12})([-+*]|\d{1,8}[.)])[ \t]+(.+)$/;
const heading=/^ {0,3}(#{1,6})[ \t]+(.+)$/;
const fence=/^ {0,3}(`{3,}|~{3,})/;
const quote=/^ {0,3}>[ \t]?/;
const rule=/^ {0,3}(?:-{3,}|_{3,}|\*{3,})[ \t]*$/;
function renderList(lines, i, depth=0) {
  const first=lines[i].match(listItem);
  const indent=first[1].length, ordered=/^\d/.test(first[2]);
  const tag=ordered?'ol':'ul', start=ordered?parseInt(first[2],10):1;
  let html='<'+tag+(start!==1?' start="'+start+'"':'')+'>';
  while(i<lines.length){
    const row=lines[i].match(listItem);
    if(!row || row[1].length!==indent || /^\d/.test(row[2])!==ordered)break;
    html+='<li>'+inline(row[3]);i++;
    while(depth<5 && i<lines.length && (lines[i].match(listItem)?.[1].length??-1)>indent){
      const nested=renderList(lines,i,depth+1);
      html+=nested.html;i=nested.i;
    }
    html+='</li>';
  }
  return {i,html:html+'</'+tag+'>'};
}

function blocks(lines,depth=0){
  const output=[];
  let i=0;
  while(i<lines.length){
    const line=lines[i];
    if(!line.trim()){i++;continue}
    const mark=line.match(fence)?.[1];
    if(mark){
      const code=[];i++;
      while(i<lines.length){
        const s=lines[i++].trim();
        if(s.startsWith(mark)&&(mark[0]==='`'?/^`+$/:/^~+$/).test(s))break;
        code.push(lines[i-1]);
      }
      output.push('<pre><code>'+escape(code.join('\n'))+'</code></pre>');
      continue;
    }
    const h=line.match(heading);
    if(h){
      const tag='h'+h[1].length;
      output.push('<'+tag+'>'+inline(h[2].replace(/\s+#+$/,''))+'</'+tag+'>');i++;continue;
    }
    if(rule.test(line)){output.push('<hr>');i++;continue}
    if(quote.test(line)&&depth<4){
      const quoted=[];
      while(i<lines.length&&quote.test(lines[i]))quoted.push(lines[i++].replace(quote,''));
      output.push('<blockquote>'+blocks(quoted,depth+1)+'</blockquote>');continue;
    }
    if(startsTable(lines,i)){
      const header=tableRow(cells(line),'th');
      const rows=[];i+=2;
      while(i<lines.length && lines[i].includes('|') && !fence.test(lines[i]) && !heading.test(lines[i]) && !startsTable(lines,i)){
        rows.push(tableRow(cells(lines[i++]),'td'));
      }
      output.push('<div class="table-scroll"><table><thead>'+header+'</thead><tbody>'+rows.join('')+'</tbody></table></div>');
      continue;
    }
    if(listItem.test(line)){
      const section=renderList(lines,i);i=section.i;output.push(section.html);continue;
    }
    const paragraph=[inline(line)];i++;
    while(i<lines.length && lines[i].trim() && !heading.test(lines[i]) && !rule.test(lines[i]) &&
      !quote.test(lines[i]) && !listItem.test(lines[i]) && !fence.test(lines[i]) && !startsTable(lines,i)){
      paragraph.push(inline(lines[i++]));
    }
    output.push('<p>'+paragraph.join('<br>')+'</p>');
  }
  return output.join('\n');
}

export function reportHTML(text){
  return blocks(String(text??'').replace(/\r\n?/g,'\n').replace(/\0/g,'�').split('\n'));
}
