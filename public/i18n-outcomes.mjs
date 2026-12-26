import {outcomeErrors} from './outcomes.mjs'

export const labels=Object.freeze({
  goal:'转化目标',sessions:'落地会话数',convertingSessions:'含转化的会话数',
  rate:'会话转化率',outcomeScope:'会话统计范围',outcomes:'站内转化'
})
export const reasons=Object.freeze({
  outcomeMissing:'其中一次没有可用的站内转化数据。',
  outcomeGoal:'两次统计的转化目标不同。',
  outcomeTarget:'两次会话统计必须对应同一个目标网址。',
  outcomeFilters:'两次会话统计的渠道或设备不同，或筛选条件不完整。',
  outcomeDates:'会话统计时段须先后有序、互不重叠且天数相等。',
  outcomeZero:'至少一个时段没有落地会话，无法比较转化率。'
})

export const followUps=Object.freeze({
  inspect_path:'按设备走一遍从落地页到转化的流程，核对按钮、表单和事件是否正常。先查明原因，再决定是否改页面。',
  inspect_channel:'转化会话减少，转化率没有下降。先查渠道流量和追踪是否完整。',
  repeat_window:'保留当前版本，再观察一个等长时段。核实转化事件，单次变化不足以证明效果。'
})

// zh-TW, en, ja, ko, es, fr, de, pt-BR
export default {
  '索取书单':['索取書單','Request a reading list','ブックリストを請求','추천 도서 목록 요청','Solicitar una lista de lectura','Demander une liste de lecture','Leseliste anfordern','Solicitar lista de leitura'],
  [followUps.inspect_path]:[
    '按裝置走一遍從到達頁面到轉換的流程，核對按鈕、表單和事件。查明原因再決定是否修改頁面。',
    'Test the path from landing page to conversion on each device. Check buttons, forms and event tracking before changing the page.',
    'デバイス別にランディングページからコンバージョンまでを試し、ボタン、フォーム、イベントを確認してから変更を検討してください。',
    '기기별로 방문부터 전환까지 진행해 보세요. 페이지를 수정하기 전에 버튼, 양식, 이벤트 추적을 확인하세요.',
    'Prueba el recorrido hasta la conversión en cada dispositivo. Revisa botones, formularios y eventos antes de editar la página.',
    'Testez le parcours de conversion sur chaque appareil. Vérifiez les boutons, formulaires et événements avant de modifier la page.',
    'Prüfe den Weg zur Conversion auf jedem Gerät. Teste Schaltflächen, Formulare und die Ereigniserfassung vor einer Änderung.',
    'Teste o caminho até a conversão em cada dispositivo. Confira botões, formulários e eventos antes de editar a página.'
  ],
  [followUps.inspect_channel]:[
    '有轉換的工作階段變少，轉換率沒有下降。先查管道流量和追蹤是否完整。',
    'Fewer sessions converted, but the rate held or rose. Check channel volume and tracking coverage first.',
    'コンバージョンに至ったセッション数が減り、率は維持または上昇しました。まずチャネルの流入と計測漏れを確認してください。',
    '전환 세션은 줄었지만 전환율은 유지되거나 올랐습니다. 채널 유입과 추적 누락을 먼저 확인하세요.',
    'Hubo menos sesiones con conversión sin que bajara la tasa. Revisa primero el tráfico del canal y la cobertura de medición.',
    'Moins de sessions ont converti sans baisse du taux. Vérifiez le trafic du canal et la couverture du suivi.',
    'Weniger Sitzungen mit Conversion bei stabiler oder steigender Rate. Prüfe zuerst Kanalvolumen und Tracking.',
    'Menos sessões converteram, mas a taxa não caiu. Verifique o tráfego do canal e a cobertura do rastreamento.'
  ],
  [followUps.repeat_window]:[
    '保留目前版本，再觀察等長時段。核實轉換事件，單次變動不足以證明成效。',
    'Keep this version for another equal window. Verify the goal event. A single change in counts cannot establish impact.',
    '同じ期間、現状のまま再測定し、目標イベントを確認してください。1 回の変化だけでは効果を判断できません。',
    '같은 기간 동안 현 버전을 유지하고 목표 이벤트를 검증하세요. 한 번의 변화만으로 효과를 입증할 수 없습니다.',
    'Mantén la versión durante otro período igual y valida el evento. Una sola variación no demuestra el impacto.',
    'Conservez cette version sur une autre période identique. Vérifiez l’événement de conversion. Une variation isolée ne prouve pas l’effet.',
    'Behalte diese Version für einen gleich langen Zeitraum bei. Prüfe das Zielereignis. Eine einzelne Änderung belegt keine Wirkung.',
    'Mantenha a versão por outro período igual e valide o evento. Uma variação isolada não comprova o impacto.'
  ],
  [labels.goal]:[
    '轉換目標','Conversion goal','コンバージョン目標','전환 목표',
    'Objetivo de conversión','Objectif de conversion','Conversion-Ziel','Meta de conversão'
  ],
  [labels.sessions]:[
    '從本頁開始的工作階段數','Landing sessions','このページで開始したセッション数','이 페이지에서 시작한 세션 수',
    'Sesiones iniciadas en esta página','Sessions débutant sur cette page','Einstiege auf dieser Seite','Sessões iniciadas nesta página'
  ],
  [labels.convertingSessions]:[
    '有轉換的工作階段數','Converting sessions','コンバージョンがあったセッション数','전환 세션 수',
    'Sesiones con conversión','Sessions avec conversion','Sitzungen mit Conversion','Sessões com conversão'
  ],
  [labels.rate]:[
    '工作階段轉換率','Session conversion rate','セッションのコンバージョン率','세션 전환율',
    'Tasa de conversión por sesión','Taux de conversion par session','Conversion-Rate pro Sitzung','Taxa de conversão por sessão'
  ],
  [labels.outcomeScope]:[
    '工作階段統計範圍','Session scope','セッションの集計範囲','세션 집계 범위',
    'Alcance de las sesiones','Périmètre des sessions','Zeitraum und Sitzungsfilter','Escopo das sessões'
  ],
  [labels.outcomes]:[
    '站內轉換','On-site conversions','サイト内コンバージョン','사이트 내 전환',
    'Conversiones en el sitio','Conversions sur le site','Website-Conversions','Conversões no site'
  ],
  '添加站内转化':[
    '新增站內轉換','Add on-site conversions','サイト内コンバージョンを追加','사이트 내 전환 추가',
    'Añadir conversiones del sitio','Ajouter les conversions du site','Website-Conversions hinzufügen','Adicionar conversões do site'
  ],
  '选填 · 按会话统计':[
    '選填 · 以工作階段計算','Optional · By session','任意 · セッション単位','선택 사항 · 세션 기준',
    'Opcional · Por sesión','Facultatif · Par session','Optional · Pro Sitzung','Opcional · Por sessão'
  ],
  '例如：预约试听':[
    '例如，預約試聽','e.g. Book a trial lesson','例　体験レッスンの予約','예시 수업 예약',
    'Ej. reservar una clase de prueba','Ex. réserver un cours d’essai','Z. B. Probestunde buchen','Ex. agendar uma aula experimental'
  ],
  '按同一目标和筛选条件统计会话，每次会话只计一次转化。':[
    '請使用相同目標和篩選條件。每個工作階段最多計一次轉換。',
    'Use one goal and the same filters for both counts. Count each session at most once, even if the goal occurred multiple times.',
    '同じ目標と条件で集計します。1 回のセッションで複数回達成しても 1 回だけ数えます。',
    '같은 목표와 필터를 적용하세요. 여러 번 전환해도 세션당 한 번만 집계하세요.',
    'Usa el mismo objetivo y los mismos filtros. Cuenta cada sesión una sola vez aunque haya varias conversiones.',
    'Gardez le même objectif et les mêmes filtres. Comptez chaque session une seule fois, même en cas de conversions multiples.',
    'Dasselbe Ziel und dieselben Filter verwenden. Jede Sitzung auch bei mehreren Conversions nur einmal zählen.',
    'Use a mesma meta e os mesmos filtros. Conte cada sessão apenas uma vez, mesmo quando houver várias conversões.'
  ],
  '转化按页面会话统计，不能归因于某个查询、AI 引用或本次改动。':[
    '轉換以從本頁開始的工作階段計算，無法歸因於某個查詢、AI 引用或本次修改。',
    'Conversions are counted by landing session. These counts cannot attribute a conversion to a query, AI citation or edit.',
    'このページで始まったセッション単位の集計です。検索語、AI の引用、今回の編集が成果の原因とは判断できません。',
    '이 페이지에서 시작한 세션을 기준으로 집계합니다. 특정 검색어, AI 인용 또는 이번 수정의 효과로 단정할 수 없습니다.',
    'Se cuentan sesiones iniciadas en esta página. No se puede atribuir la conversión a una consulta, una cita de IA ni esta edición.',
    'Le calcul porte sur les sessions débutant sur cette page. Il ne permet pas d’attribuer une conversion à une requête, une citation IA ou cette modification.',
    'Gezählt werden Sitzungen mit Einstieg auf dieser Seite. Die Daten belegen keine Ursache durch eine Suchanfrage, ein KI-Zitat oder die Änderung.',
    'A contagem considera sessões iniciadas nesta página. Ela não atribui conversões a uma consulta, citação de IA ou alteração.'
  ],
  [outcomeErrors.fields]:[
    '請一併填寫轉換目標、兩項工作階段數和統計範圍。若資料不明，請全部留空。',
    'Enter a goal, both session counts and the session scope. If unknown, leave all four fields blank.',
    '目標、2 種類のセッション数、集計範囲をすべて入力してください。不明な場合は 4 項目とも空欄にします。',
    '전환 목표, 두 세션 수, 집계 범위를 모두 입력하세요. 모르면 네 항목 모두 비워 두세요.',
    'Indica el objetivo, ambas cifras de sesiones y su alcance. Si faltan datos, deja los cuatro campos en blanco.',
    'Indiquez l’objectif, les deux nombres de sessions et leur périmètre. Si vous manquez de données, laissez les quatre champs vides.',
    'Ziel, beide Sitzungszahlen und Filter angeben. Bei fehlenden Daten alle vier Felder leer lassen.',
    'Informe a meta, as duas contagens de sessões e o escopo. Se faltarem dados, deixe os quatro campos em branco.'
  ],
  [outcomeErrors.goal]:[
    '請填寫明確的轉換目標，最多 120 個字元。','Enter a specific conversion goal of up to 120 characters.',
    '具体的なコンバージョン目標を 120 文字以内で入力してください。','구체적인 전환 목표를 120자 이내로 입력하세요.',
    'Indica un objetivo de conversión concreto de hasta 120 caracteres.','Précisez l’objectif de conversion en 120 caractères maximum.',
    'Ein konkretes Conversion-Ziel mit maximal 120 Zeichen eingeben.','Informe uma meta de conversão específica com até 120 caracteres.'
  ],
  [outcomeErrors.counts]:[
    '工作階段數請填非負整數，移除分隔符號、小數和單位。','Enter non-negative whole numbers without separators, decimals or units.',
    'セッション数は 0 以上の整数で入力し、区切り文字、小数、単位は含めないでください。','구분 기호, 소수점, 단위 없이 0 이상의 정수를 입력하세요.',
    'Usa números enteros no negativos, sin separadores, decimales ni unidades.','Saisissez des entiers positifs ou nuls, sans séparateurs, décimales ni unités.',
    'Ganze Zahlen ab 0 ohne Trennzeichen, Nachkommastellen oder Einheiten angeben.','Use números inteiros não negativos, sem separadores, decimais ou unidades.'
  ],
  [outcomeErrors.exceeded]:[
    '有轉換的工作階段數不能高於總工作階段數。請按工作階段計算，避免重複計入事件。',
    'Converting sessions cannot exceed landing sessions. Count each session with a goal event once.',
    '目標を達成したセッション数が総セッション数を超えています。イベントが複数あってもセッションごとに 1 回だけ数えてください。',
    '전환 세션 수는 전체 방문 세션 수를 넘을 수 없습니다. 전환 이벤트가 발생한 세션을 한 번씩만 세세요.',
    'Las sesiones con conversión no pueden superar las sesiones de entrada. Cuenta cada sesión con el evento una sola vez.',
    'Le nombre de sessions avec conversion dépasse le total. Comptez chaque session ayant atteint l’objectif une seule fois.',
    'Sitzungen mit Conversion können die Einstiege nicht übersteigen. Jede Sitzung mit Zielereignis nur einmal zählen.',
    'As sessões com conversão não podem superar as sessões de entrada. Conte cada sessão com o evento uma única vez.'
  ],
  [outcomeErrors.scope]:[
    '請依範例填寫有效日期、管道、裝置和到達網頁路徑，以豎線分隔四段。',
    'Enter valid dates, channel, device and landing path as in the example. Separate the four parts with vertical bars.',
    '例に従い、有効な期間、チャネル、デバイス、ランディングページのパスを縦線で区切ってください。',
    '예시처럼 유효한 날짜, 채널, 기기, 방문 페이지 경로를 세로줄로 구분하세요.',
    'Indica fechas válidas, canal, dispositivo y ruta de entrada como en el ejemplo. Separa las cuatro partes con barras verticales.',
    'Saisissez les dates, le canal, l’appareil et le chemin de la page d’entrée comme dans l’exemple. Séparez les quatre parties par des barres verticales.',
    'Gültigen Zeitraum, Kanal, Gerät und Einstiegspfad wie im Beispiel mit senkrechten Strichen trennen.',
    'Informe datas válidas, canal, dispositivo e caminho da página de entrada como no exemplo. Separe as quatro partes por barras verticais.'
  ],
  [outcomeErrors.target]:[
    '統計範圍的到達網頁須與目標網址一致，包括查詢參數。',
    'The landing page in the session scope must match the target URL, including query parameters.',
    '集計範囲のランディングページはクエリパラメータを含めて対象 URL と一致する必要があります。',
    '세션 집계 범위의 방문 페이지는 쿼리 매개변수까지 대상 URL과 일치해야 합니다.',
    'La página de entrada debe coincidir con la URL de destino, incluidos los parámetros de consulta.',
    'La page d’entrée doit correspondre à l’URL cible, paramètres de requête compris.',
    'Die Einstiegsseite muss einschließlich der Abfrageparameter mit der Ziel-URL übereinstimmen.',
    'A página de entrada deve corresponder à URL de destino, incluindo os parâmetros de consulta.'
  ],
  [reasons.outcomeMissing]:[
    '其中一次沒有可用的站內轉換資料。','One check has no usable on-site conversion data.',
    '片方の確認に利用可能なコンバージョンデータがありません。','한쪽에 사용할 수 있는 사이트 전환 데이터가 없습니다.',
    'Faltan datos de conversión válidos en una de las revisiones.','Les données de conversion manquent pour l’un des contrôles.',
    'Für eine Prüfung fehlen gültige Conversion-Daten.','Uma das verificações não tem dados válidos de conversão no site.'
  ],
  [reasons.outcomeGoal]:[
    '兩次統計的轉換目標不同。','The conversion goals differ.','コンバージョン目標が異なります。','전환 목표가 다릅니다.',
    'Los objetivos de conversión son distintos.','Les objectifs de conversion diffèrent.','Die Conversion-Ziele unterscheiden sich.','As metas de conversão são diferentes.'
  ],
  [reasons.outcomeTarget]:[
    '兩次工作階段統計必須對應同一個目標網址。','Both sets of sessions must refer to the same target URL.',
    '同じ対象 URL のセッションを比較してください。','두 기간의 세션은 같은 대상 URL에 해당해야 합니다.',
    'Ambos conjuntos de sesiones deben corresponder a la misma URL.','Les deux ensembles de sessions doivent concerner la même URL cible.',
    'Beide Sitzungsgruppen müssen dieselbe Ziel-URL betreffen.','Os dois grupos de sessões devem se referir à mesma URL de destino.'
  ],
  [reasons.outcomeFilters]:[
    '兩次工作階段統計的管道或裝置不同，或篩選條件不完整。','Session channels or devices differ, or filters are incomplete.',
    'チャネルやデバイスが異なるか、集計条件が不足しています。','세션 채널 또는 기기가 다르거나 필터가 누락되었습니다.',
    'El canal o dispositivo difiere, o faltan filtros.','Les canaux ou appareils diffèrent, ou les filtres sont incomplets.',
    'Kanal oder Gerät ist unterschiedlich oder die Sitzungsfilter sind unvollständig.','O canal ou dispositivo difere, ou faltam filtros.'
  ],
  [reasons.outcomeDates]:[
    '工作階段統計期間須依序排列、互不重疊且天數相同。','Use equal, non-overlapping session periods in chronological order.',
    '期間は時系列順で重複しない同じ日数にしてください。','세션 기간은 시간 순서대로 겹치지 않게 같은 일수로 설정하세요.',
    'Usa períodos de sesiones en orden cronológico, sin solapamiento y con el mismo número de días.',
    'Les périodes de sessions doivent se suivre sans chevauchement et avoir la même durée.',
    'Gleich lange, nicht überlappende Sitzungszeiträume in zeitlicher Reihenfolge verwenden.',
    'Use períodos de sessões com o mesmo número de dias, em ordem cronológica e sem sobreposição.'
  ],
  [reasons.outcomeZero]:[
    '至少有一段期間沒有到達工作階段，無法比較轉換率。','At least one period has no landing sessions. Conversion rates cannot be compared.',
    'セッションが 0 件の期間があるため、コンバージョン率を比較できません。','한 기간 이상의 방문 세션 수가 0이므로 전환율을 비교할 수 없습니다.',
    'Uno o ambos períodos no tienen sesiones de entrada. No se pueden comparar las tasas.',
    'Au moins une période ne compte aucune session d’entrée. Impossible de comparer les taux.',
    'In mindestens einem Zeitraum gab es keine Einstiege. Die Conversion-Raten sind nicht vergleichbar.',
    'Pelo menos um período não tem sessões de entrada. Não é possível comparar as taxas.'
  ]
}
