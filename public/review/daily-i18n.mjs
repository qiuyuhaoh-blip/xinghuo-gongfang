// zh-TW, en, ja, ko, es, fr, de, pt-BR
export default {
  '每日订单':['每日訂單','Daily orders','日別の注文','일별 주문','Pedidos diarios','Commandes par jour','Tägliche Bestellungen','Pedidos diários'],
  '导入每日汇总，自动计算前后各 28 天。':[
    '匯入每日彙總，自動計算前後各 28 天。',
    'Import daily totals to compare the 28 days on each side of the cutoff.',
    '日別集計を読み込み、基準日の前後 28 日間ずつを自動で集計します。',
    '일별 집계를 가져와 기준일 전후 각 28일의 합계를 자동으로 계산합니다.',
    'Importa los totales diarios para comparar los 28 días anteriores y posteriores a la fecha de corte.',
    'Importez les totaux quotidiens pour comparer les 28 jours avant et après la date de référence.',
    'Importieren Sie Tagessummen für den Vergleich der je 28 Tage vor und nach dem Stichtag.',
    'Importe os totais diários para comparar os 28 dias antes e depois da data de corte.'
  ],
  '日期':['日期','Date','日付','날짜','Fecha','Date','Datum','Data'],
  '渠道':['管道','Channel','チャネル','채널','Canal','Canal','Kanal','Canal'],
  '设备':['裝置','Device','デバイス','기기','Dispositivo','Appareil','Gerät','Dispositivo'],
  '归因方式':[
    '歸因方式',
    'Attribution model',
    'アトリビューション モデル',
    '기여 분석 모델',
    'Modelo de atribución',
    'Modèle d’attribution',
    'Attributionsmodell',
    'Modelo de atribuição'
  ],
  '每日订单表仅接受脱敏汇总。请按模板核对格式，移除多余或重复列。':[
    '每日訂單表僅接受去識別化的彙總資料。請依照範本檢查格式，移除多餘或重複欄位。',
    'Only de-identified daily totals are accepted. Check the template and remove extra or duplicate columns.',
    '個人を特定できない日別集計のみ読み込めます。テンプレートと照らし合わせ、余分な列や重複列を削除してください。',
    '개인 식별 정보를 제거한 일별 집계만 사용할 수 있습니다. 서식을 확인하고 불필요하거나 중복된 열을 삭제하세요.',
    'Solo se aceptan totales diarios sin identificadores. Revisa la plantilla y elimina columnas adicionales o duplicadas.',
    'Seuls les totaux quotidiens anonymisés sont acceptés. Vérifiez le modèle et retirez les colonnes en trop ou en double.',
    'Nur anonymisierte Tagessummen sind zulässig. Prüfen Sie die Vorlage und entfernen Sie zusätzliche oder doppelte Spalten.',
    'São aceitos apenas totais diários sem identificadores. Confira o modelo e remova colunas extras ou duplicadas.'
  ],
  '缺少必填列 {0}。':[
    '缺少必要欄位 {0}。',
    'Missing required column {0}.',
    '必須の列「{0}」がありません。',
    '필수 열 {0} 항목이 없습니다.',
    'Falta la columna obligatoria {0}.',
    'La colonne obligatoire « {0} » manque.',
    'Die erforderliche Spalte „{0}“ fehlt.',
    'Falta a coluna obrigatória {0}.'
  ],
  '请核对每日汇总中的「{0}」。':[
    '請核對每日彙總中的「{0}」。',
    'Check “{0}” in the daily totals.',
    '日別集計の「{0}」を確認してください。',
    '일별 집계에서 ‘{0}’ 항목을 확인하세요.',
    'Comprueba «{0}» en los totales diarios.',
    'Vérifiez « {0} » dans les totaux quotidiens.',
    'Prüfen Sie „{0}“ in den Tagessummen.',
    'Confira “{0}” nos totais diários.'
  ],
  '各天的「{0}」必须一致。':[
    '每天的「{0}」必須一致。',
    '“{0}” must match across all days.',
    'すべての日で「{0}」を統一してください。',
    '모든 날짜에서 ‘{0}’ 항목이 같아야 합니다.',
    '«{0}» debe coincidir en todos los días.',
    '« {0} » doit être identique pour tous les jours.',
    '„{0}“ muss an allen Tagen übereinstimmen.',
    '“{0}” deve ser igual em todos os dias.'
  ],
  '缺少 {0} 的每日汇总，请核对原报表。':[
    '缺少 {0} 的每日彙總，請核對原始報表。',
    'Daily totals are missing for {0}. Check the source report.',
    '{0} の日別集計がありません。元のレポートを確認してください。',
    '{0}의 일별 집계가 없습니다. 원본 보고서를 확인하세요.',
    'Faltan los totales diarios del {0}. Revisa el informe original.',
    'Les totaux du {0} manquent. Vérifiez le rapport source.',
    'Die Tagessummen für {0} fehlen. Prüfen Sie den Originalbericht.',
    'Faltam os totais diários de {0}. Confira o relatório de origem.'
  ],
  '日期 {0} 重复，请按天汇总后重试。':[
    '日期 {0} 重複，請按天彙總後再試。',
    'Duplicate date {0}. Aggregate by day and try again.',
    '{0} が重複しています。日別に集計してから再試行してください。',
    '{0} 날짜가 중복됩니다. 날짜별로 집계한 뒤 다시 시도하세요.',
    'La fecha {0} está duplicada. Agrupa los datos por día y vuelve a intentarlo.',
    'La date {0} apparaît plusieurs fois. Regroupez les données par jour et réessayez.',
    'Das Datum {0} ist doppelt. Fassen Sie die Daten nach Tag zusammen und versuchen Sie es erneut.',
    'Data duplicada em {0}. Agrupe os dados por dia e tente de novo.'
  ],
  '「{0}」合计超出范围，请核对原报表。':[
    '「{0}」合計超出範圍，請核對原始報表。',
    'The total for “{0}” exceeds the supported range. Check the source report.',
    '「{0}」の合計が範囲外です。元のレポートを確認してください。',
    '‘{0}’ 합계가 허용 범위를 벗어났습니다. 원본 보고서를 확인하세요.',
    'El total de «{0}» supera el rango admitido. Revisa el informe original.',
    'Le total de « {0} » dépasse la plage autorisée. Vérifiez le rapport source.',
    'Die Summe für „{0}“ liegt außerhalb des zulässigen Bereichs. Prüfen Sie den Originalbericht.',
    'O total de “{0}” excede o intervalo aceito. Confira o relatório de origem.'
  ]
}
