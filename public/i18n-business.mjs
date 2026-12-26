import {businessErrors as E,businessLabels as L} from './business.mjs'

// zh-TW, en, ja, ko, es, fr, de, pt-BR
export default {
  [E.gsc]:[
    '商業篩選需要同時提供查詢表。',
    'Supply a query table to use business filters.',
    'ビジネス条件で絞り込むには検索語句の表が必要です。',
    '비즈니스 필터를 사용하려면 검색어 표를 제공하세요.',
    'Los filtros comerciales requieren una tabla de consultas.',
    'Le filtrage commercial nécessite un tableau de requêtes.',
    'Für Geschäftsfilter ist eine Suchanfragentabelle erforderlich.',
    'Os filtros comerciais exigem uma tabela de consultas.'
  ],
  [E.fields]:[
    '請檢查商業篩選欄位，至少提供一條詞組規則或近期紀錄。',
    'Check the business fields. Provide at least one phrase rule or recent record.',
    'ビジネス条件を確認し、フレーズのルールか直近の記録を 1 件以上指定してください。',
    '비즈니스 필드를 확인하고 구문 규칙이나 최근 기록을 하나 이상 입력하세요.',
    'Revisa los campos comerciales. Añade al menos una regla de frases o un registro reciente.',
    'Vérifiez les filtres commerciaux. Ajoutez au moins une règle de mots-clés ou une mesure récente.',
    'Geschäftsfilter prüfen. Mindestens eine Wortgruppe oder einen aktuellen Messwert angeben.',
    'Confira os filtros comerciais. Inclua ao menos uma regra de termos ou um registro recente.'
  ],
  [E.terms]:[
    '每組最多 100 個不重複的詞組，每個限 1 至 120 個字元。',
    'Use up to 100 unique phrases per list, each 1–120 characters long.',
    'リストごとに 1～120 文字の重複しないフレーズを最大 100 件指定できます。',
    '목록마다 1~120자의 중복되지 않는 구문을 최대 100개 입력하세요.',
    'Usa hasta 100 frases únicas por lista, de 1 a 120 caracteres cada una.',
    'Indiquez au maximum 100 expressions distinctes de 1 à 120 caractères par liste.',
    'Pro Liste sind bis zu 100 eindeutige Wortgruppen mit jeweils 1–120 Zeichen möglich.',
    'Use até 100 frases exclusivas por lista, cada uma com 1 a 120 caracteres.'
  ],
  [E.recent]:[
    '最多 5000 筆近期紀錄。精確查詢不能重複，曝光次數須為非負整數。未測請省略。',
    'Use up to 5,000 recent records with unique exact queries and nonnegative integer impressions. Omit unmeasured data.',
    '直近の記録は最大 5,000 件です。完全一致の検索語句は重複不可です。表示回数は 0 以上の整数で、未測定の場合は省略してください。',
    '최근 기록은 최대 5,000개입니다. 정확히 일치하는 검색어는 중복할 수 없습니다. 노출수는 0 이상의 정수로 입력하고 미측정 값은 생략하세요.',
    'Hasta 5000 registros recientes con consultas exactas únicas e impresiones enteras no negativas. Omite los datos sin medir.',
    'Jusqu’à 5 000 mesures récentes. Utilisez des requêtes exactes distinctes et des nombres entiers positifs ou nuls. Omettez les valeurs non mesurées.',
    'Bis zu 5.000 aktuelle Datensätze. Jede exakte Suchanfrage nur einmal angeben. Impressionen als ganze Zahlen ab 0. Nicht gemessene Werte weglassen.',
    'Até 5.000 registros recentes com consultas exatas únicas e impressões inteiras não negativas. Omita os dados não medidos.'
  ],
  [E.conflict]:[
    '同一查詢的分期曝光與查詢表總數衝突。請復核日期、篩選條件和曝光次數。',
    'Impressions for a query conflict with the table total. Check dates, filters and impression counts.',
    '同じ検索語句の期間別表示回数と表の合計が矛盾しています。日付、絞り込み条件、表示回数を確認してください。',
    '같은 검색어의 기간별 노출수가 표의 합계와 일치하지 않습니다. 날짜, 필터, 노출수를 확인하세요.',
    'Las impresiones de una consulta contradicen el total de la tabla. Revisa las fechas, los filtros y las impresiones.',
    'Les impressions d’une requête contredisent le total du tableau. Vérifiez les dates, les filtres et les impressions.',
    'Die Impressionen einer Suchanfrage widersprechen der Tabellensumme. Datumsangaben, Filter und Impressionen prüfen.',
    'As impressões de uma consulta entram em conflito com o total da tabela. Confira datas, filtros e impressões.'
  ],
  [E.scope]:[
    '近期時段須在查詢表時段內，截止日和三項篩選條件須相同。',
    'The recent window must fall within the query table period and share its end date and all three filters.',
    '直近の期間は検索語句の表の範囲内とし、終了日と 3 つの絞り込み条件を一致させてください。',
    '최근 기간은 검색어 표 기간에 포함되어야 하며 종료일과 세 가지 필터가 모두 같아야 합니다.',
    'El periodo reciente debe estar dentro del de la tabla, con la misma fecha final y los mismos tres filtros.',
    'La période récente doit être comprise dans celle du tableau, avec la même date de fin et les trois mêmes filtres.',
    'Der aktuelle Zeitraum muss im Tabellenzeitraum liegen. Enddatum und alle drei Filter müssen übereinstimmen.',
    'O período recente deve estar dentro do período da tabela, com a mesma data final e os mesmos três filtros.'
  ],
  [E.prior]:[
    '前期須與近期等長、緊鄰且篩選條件相同。填寫前期曝光時需提供前期範圍。',
    'The preceding window must be adjacent, equally long and use the same filters. Specify it when supplying prior impressions.',
    '前期は直近の期間と連続し、長さと絞り込み条件が同じである必要があります。前期の表示回数を入力する場合は範囲も指定してください。',
    '이전 기간은 최근 기간 바로 앞에 오며 길이와 필터가 같아야 합니다. 이전 노출수를 입력할 때 기간도 지정하세요.',
    'El periodo anterior debe ser consecutivo, de igual duración y con los mismos filtros. Indícalo si incluyes impresiones anteriores.',
    'Les deux périodes doivent se suivre, avec la même durée et les mêmes filtres. Précisez la période précédente si vous indiquez ses impressions.',
    'Der Vorzeitraum muss direkt davorliegen, gleich lang sein und dieselben Filter verwenden. Bei früheren Impressionen den Vorzeitraum angeben.',
    'O período anterior deve ser consecutivo, com a mesma duração e os mesmos filtros. Informe o período ao incluir impressões anteriores.'
  ],
  [L.prioritize]:[
    '優先核實買家需求與到達頁面','Prioritize buyer needs and landing page fit','購入者のニーズとランディングページの適合性を優先確認',
    '구매자 요구와 방문 페이지의 적합성 우선 확인','Prioriza la intención de compra y la página de destino',
    'Vérifier en priorité le besoin d’achat et la pertinence de la page de destination',
    'Kaufinteresse und passende Zielseite vorrangig prüfen','Priorize a intenção de compra e a adequação da página de destino'
  ],
  [L.investigate]:[
    '先核實購買意向和近期需求','Check purchase intent and recent demand first','購入意向と直近の需要を先に確認',
    '구매 의도와 최근 수요 먼저 확인','Comprueba primero la intención de compra y la demanda reciente',
    'Vérifier d’abord l’intention d’achat et la demande récente','Zunächst Kaufabsicht und aktuelle Nachfrage prüfen',
    'Verifique primeiro a intenção de compra e a demanda recente'
  ],
  [L.observe]:[
    '持續觀察，暫緩改寫','Monitor before rewriting','書き換えを保留して経過観察','수정을 보류하고 계속 관찰',
    'Observa antes de reescribir','Observer avant de réécrire','Vor dem Umschreiben weiter beobachten','Observe antes de reescrever'
  ],
  [L.hold]:[
    '暫停選詞，先核查排除條件或資料範圍','Pause selection and check exclusions or data scope',
    '選定を保留し、除外条件またはデータ範囲を確認','선택을 보류하고 제외 조건이나 데이터 범위 확인',
    'Pausa la selección y revisa las exclusiones o el alcance de los datos',
    'Suspendre la sélection et vérifier les exclusions ou le périmètre des données',
    'Auswahl anhalten und Ausschlüsse oder Datenumfang prüfen','Pause a seleção e confira as exclusões ou o escopo dos dados'
  ],
  [L.summary]:[
    '有效列 {0} · 已排除 {1} · 近期零曝光 {2} · 重複列 {3} · 近期有曝光 {4} · 近期未知 {5}',
    'Valid rows {0} · Excluded {1} · Zero recent impressions {2} · Duplicate rows {3} · Rows with recent impressions {4} · Recent activity unknown {5}',
    '有効行 {0} · 除外 {1} · 直近の表示なし {2} · 重複行 {3} · 直近の表示あり {4} · 直近の状況不明 {5}',
    '유효 행 {0} · 제외 {1} · 최근 노출 없음 {2} · 중복 행 {3} · 최근 노출 있음 {4} · 최근 기록 미상 {5}',
    'Filas válidas {0} · Excluidas {1} · Sin impresiones recientes {2} · Duplicadas {3} · Con impresiones recientes {4} · Actividad reciente desconocida {5}',
    'Lignes valides {0} · Exclues {1} · Sans impression récente {2} · Doublons {3} · Avec impressions récentes {4} · Activité récente inconnue {5}',
    'Gültige Zeilen {0} · Ausgeschlossen {1} · Aktuell ohne Impressionen {2} · Doppelte Zeilen {3} · Aktuell mit Impressionen {4} · Aktuelle Aktivität unbekannt {5}',
    'Linhas válidas {0} · Excluídas {1} · Sem impressões recentes {2} · Duplicadas {3} · Com impressões recentes {4} · Atividade recente desconhecida {5}'
  ],
  [L.recent]:['近期曝光','Recent impressions','直近の表示回数','최근 노출수','Impresiones recientes','Impressions récentes','Aktuelle Impressionen','Impressões recentes'],
  [L.prior]:['前期曝光','Prior impressions','前期の表示回数','이전 노출수','Impresiones anteriores','Impressions précédentes','Frühere Impressionen','Impressões anteriores'],
  [L.unmatched]:[
    '有 {0} 筆近期紀錄未匹配有效查詢，已忽略。','Ignored {0} recent records with no matching valid query.',
    '一致する有効な検索語句がない直近の記録 {0} 件を除きました。','일치하는 유효 검색어가 없는 최근 기록 {0}개를 제외했습니다.',
    'Se omitieron {0} registros recientes sin consultas válidas coincidentes.',
    '{0} mesures récentes sans requête valide correspondante ont été ignorées.',
    '{0} aktuelle Datensätze ohne passende gültige Suchanfrage wurden übersprungen.',
    '{0} registros recentes sem consulta válida correspondente foram ignorados.'
  ],
  [L.note]:[
    '買家詞由使用者指定。缺少近期紀錄時保留未知，不能據此推斷成交。',
    'Buyer terms come from your rules. Missing recent records stay unknown. These signals cannot establish sales.',
    '購入者向けの語句はユーザーが指定します。直近の記録がない場合は不明です。売上は推定できません。',
    '구매 키워드는 사용자가 지정합니다. 최근 기록이 없으면 미상으로 남기며 매출을 추정할 수 없습니다.',
    'Tú defines los términos de compra. La actividad sin registros recientes queda como desconocida. Estos datos no permiten inferir ventas.',
    'Vous définissez les expressions d’achat. Sans mesure récente, l’activité reste inconnue. Ces indices ne prouvent aucune vente.',
    'Sie legen die Kaufbegriffe fest. Fehlende aktuelle Messwerte bleiben unbekannt. Diese Hinweise belegen keine Verkäufe.',
    'Você define os termos de compra. Sem registros recentes, a atividade fica desconhecida. Esses sinais não comprovam vendas.'
  ],
  [L.buyer]:['命中買家詞','Matched buyer term','一致した購入関連語','일치하는 구매 키워드','Término de compra coincidente','Expression d’achat trouvée','Passender Kaufbegriff','Termo de compra correspondente'],
  [L.unknown]:['未測量','Unmeasured','未測定','미측정','Sin medir','Non mesuré','Nicht gemessen','Não medido'],
  [L.exclusion]:['命中排除詞','Matched exclusion','除外条件に一致','제외 조건 일치','Exclusión coincidente','Exclusion trouvée','Passender Ausschluss','Exclusão correspondente'],
  [L.dormant]:['近期零曝光','No recent impressions','直近の表示なし','최근 노출 없음','Sin impresiones recientes','Aucune impression récente','Aktuell ohne Impressionen','Sem impressões recentes'],
  [L.repeated]:['查詢重複','Duplicate query','検索語句の重複','중복 검색어','Consulta duplicada','Requête en double','Doppelte Suchanfrage','Consulta duplicada'],
  [L.truncated]:[
    '僅顯示前 {0} 筆暫停紀錄。','Only the first {0} paused rows are shown.',
    '保留した行のうち最初の {0} 件のみ表示しています。','보류된 처음 {0}개 행만 표시합니다.',
    'Solo se muestran las primeras {0} filas en pausa.','Seules les {0} premières lignes en attente sont affichées.',
    'Nur die ersten {0} zurückgestellten Zeilen werden angezeigt.','Apenas as primeiras {0} linhas pausadas são exibidas.'
  ],
  [L.excluded]:[
    '指定查詢命中排除詞，已暫停。','The requested query matched an exclusion and is on hold.',
    '指定の検索語句が除外条件に一致したため、保留しました。','지정한 검색어가 제외 조건과 일치해 보류했습니다.',
    'Se pausó la consulta solicitada por coincidir con una exclusión.','La requête demandée correspond à une exclusion et a été suspendue.',
    'Die gewählte Suchanfrage wurde wegen einer Ausschlussregel zurückgestellt.','A consulta solicitada coincidiu com uma exclusão e foi pausada.'
  ],
  [L.inactive]:[
    '指定查詢近期曝光為零，已暫停。','The requested query had zero recent impressions and is on hold.',
    '指定の検索語句は直近の表示が 0 回のため保留しました。','지정한 검색어의 최근 노출수가 0이어서 보류했습니다.',
    'Se pausó la consulta solicitada porque no tuvo impresiones recientes.','La requête demandée a été suspendue faute d’impression récente.',
    'Die gewählte Suchanfrage hatte zuletzt keine Impressionen und wurde zurückgestellt.','A consulta solicitada foi pausada por ter zero impressões recentes.'
  ],
  [L.duplicate]:[
    '指定查詢重複，需核實篩選範圍。','The requested query is duplicated. Check filters.',
    '指定の検索語句が重複しています。絞り込み条件を確認してください。','지정한 검색어가 중복됩니다. 필터를 확인하세요.',
    'La consulta solicitada está duplicada. Revisa los filtros.','La requête demandée apparaît plusieurs fois. Vérifiez les filtres.',
    'Die gewählte Suchanfrage ist mehrfach vorhanden. Filter prüfen.','A consulta solicitada está duplicada. Confira os filtros.'
  ],
  [L.not_found]:[
    '指定查詢不在有效列中。','The requested query is absent from the valid rows.',
    '有効な行に指定の検索語句がありません。','유효한 행에 지정한 검색어가 없습니다.',
    'La consulta solicitada no aparece en las filas válidas.','La requête demandée ne figure pas parmi les lignes valides.',
    'Die gewählte Suchanfrage fehlt in den gültigen Zeilen.','A consulta solicitada não aparece nas linhas válidas.'
  ],
  [L.no_candidates]:[
    '暫無可用候選詞。','No eligible queries remain.','対象となる検索語句はありません。','조건에 맞는 검색어가 없습니다.',
    'No quedan consultas aptas.','Aucune requête admissible.','Keine passenden Suchanfragen mehr vorhanden.','Nenhuma consulta qualificada restante.'
  ]
}
