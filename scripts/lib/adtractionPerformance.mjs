const LOCAL_CLICK=/^clk_[a-z0-9]+$/i;
const LOCAL_SESSION=/^fs_[a-z0-9]+$/i;

export function dateRange(days=30,now=new Date()){
  const safe=Math.min(365,Math.max(1,Math.round(Number(days)||30)));
  const to=new Date(now);
  const from=new Date(now);
  from.setUTCDate(from.getUTCDate()-(safe-1));
  return {from:from.toISOString().slice(0,10),to:to.toISOString().slice(0,10),days:safe};
}


function parseAdtractionTrackingUrl(value){
  try{
    const url=new URL(String(value||''));
    const adId=url.searchParams.get('a')||'';
    const channelId=url.searchParams.get('as')||'';
    return /^\d+$/.test(adId)&&/^\d+$/.test(channelId)?{adId,channelId}:null;
  }catch{
    return null;
  }
}

export function parseConfiguredAdtractionPartners(source){
  const partners=[];
  for(const line of String(source||'').split('\n')){
    if(!line.includes("status:'active'")) continue;
    const name=line.match(/name:'([^']+)'/)?.[1];
    const trackingUrl=line.match(/\btrackingUrl:'([^']+)'/)?.[1];
    const tracking=parseAdtractionTrackingUrl(trackingUrl);
    if(!name||!tracking) continue;
    partners.push({name,adId:tracking.adId,channelId:tracking.channelId});
  }
  return partners;
}

export function normalizeAdtractionProgram(program,channelId){
  const tracking=parseAdtractionTrackingUrl(program?.trackingURL||program?.trackingUrl);
  const approvalStatus=Number(program?.approvalStatus);
  const programStatus=Number(program?.status);
  return {
    adId:/^\d+$/.test(String(program?.adId||''))?String(program.adId):'',
    channelId:String(channelId||''),
    trackingAdId:tracking?.adId||'',
    trackingChannelId:tracking?.channelId||'',
    approvalStatus:Number.isFinite(approvalStatus)?approvalStatus:null,
    programStatus:Number.isFinite(programStatus)?programStatus:null,
    activeCommissions:Array.isArray(program?.commissions)?program.commissions.length:0,
  };
}

export function reconcileConfiguredPartners(configuredPartners,programs){
  return configuredPartners.map(partner=>{
    const matches=programs.filter(program=>program.adId===partner.adId&&program.channelId===partner.channelId);
    let status='UNKNOWN';
    let approvalStatus=null;
    let programStatus=null;
    let activeCommissions=0;
    if(matches.length===1){
      const match=matches[0];
      approvalStatus=match.approvalStatus;
      programStatus=match.programStatus;
      activeCommissions=match.activeCommissions;
      if(approvalStatus===0||approvalStatus===2||programStatus===3){
        status='VERIFIED_INACTIVE';
      }else if(
        approvalStatus===1&&
        programStatus===0&&
        match.trackingAdId===partner.adId&&
        match.trackingChannelId===partner.channelId
      ){
        status='VERIFIED_ACTIVE';
      }
    }
    return {
      name:partner.name,
      adId:partner.adId,
      channelId:partner.channelId,
      status,
      approvalStatus,
      programStatus,
      activeCommissions,
    };
  });
}

export function configuredPartnerSummary(partners){
  return {
    configured:partners.length,
    verifiedActive:partners.filter(partner=>partner.status==='VERIFIED_ACTIVE').length,
    verifiedInactive:partners.filter(partner=>partner.status==='VERIFIED_INACTIVE').length,
    unknown:partners.filter(partner=>partner.status==='UNKNOWN').length,
  };
}

export function normalizeAdtractionTransaction(transaction){
  const statusNumber=Number(transaction?.transactionStatus);
  const status=statusNumber===1?'approved'
    :statusNumber===2?'pending'
    :statusNumber===4?'claim'
    :statusNumber===5?'denied'
    :'other';
  const epi=String(transaction?.click?.epi||transaction?.epi||'');
  return {
    partner:String(transaction?.click?.programName||transaction?.programName||'Okänt program'),
    currency:String(transaction?.currency||'SEK'),
    status,
    commission:Number(transaction?.commission)||0,
    hasLocalClickFormat:LOCAL_CLICK.test(epi),
  };
}

export function normalizeAdtractionClick(click){
  const epi=String(click?.epi||'');
  const epi2=String(click?.epi2||'');
  return {
    partner:String(click?.programName||'Okänt program'),
    currency:String(click?.currency||'SEK'),
    clickAt:String(click?.clickDate||''),
    localClickId:LOCAL_CLICK.test(epi)?epi:'',
    localSessionId:LOCAL_SESSION.test(epi2)?epi2:'',
  };
}

export function attributionCoverage(clicks,since){
  const cutoff=Date.parse(since);
  const recent=Number.isFinite(cutoff)
    ? clicks.filter(click=>Date.parse(click.clickAt)>=cutoff)
    : clicks;
  const tagged=recent.filter(click=>click.localClickId);
  const sessions=new Set(tagged.map(click=>click.localSessionId).filter(Boolean));
  const ratio=recent.length?tagged.length/recent.length:null;
  const status=recent.length<3?'no_signal':ratio>=0.9?'healthy':ratio>=0.5?'watch':'warning';
  return {
    since,
    attributionBasis:'reference_format_only',
    firstPartyMatchStatus:'UNKNOWN',
    clicks:recent.length,
    taggedClicks:tagged.length,
    distinctFunnelSessions:sessions.size,
    tagCoverage:ratio,
    status,
  };
}

export function aggregatePerformance(transactions,clicks){
  const grouped=new Map();

  function getRow(partner,currency){
    const key=[partner,currency].join('|');
    if(!grouped.has(key)){
      grouped.set(key,{
        partner,
        currency,
        totalClicks:0,
        taggedClicks:0,
        distinctTaggedClicks:0,
        distinctFunnelSessions:0,
        totalTransactions:0,
        approvedTransactions:0,
        pendingTransactions:0,
        deniedTransactions:0,
        claims:0,
        otherTransactions:0,
        matchedTransactions:null,
        formatTaggedTransactions:0,
        matchedApprovedTransactions:null,
        formatTaggedApprovedTransactions:0,
        attributionBasis:'reference_format_only',
        firstPartyMatchStatus:'UNKNOWN',
        approvedCommission:0,
        pendingCommission:0,
        approvedRevenuePerClick:0,
        approvedRevenuePerTaggedClick:null,
        approvedConversionRate:0,
        taggedApprovedConversionRate:null,
        tagCoverage:0,
        _clickIds:new Set(),
        _sessionIds:new Set(),
      });
    }
    return grouped.get(key);
  }

  for(const click of clicks){
    const row=getRow(click.partner,click.currency);
    row.totalClicks+=1;
    if(click.localClickId){
      row.taggedClicks+=1;
      row._clickIds.add(click.localClickId);
    }
    if(click.localSessionId) row._sessionIds.add(click.localSessionId);
  }

  for(const transaction of transactions){
    const row=getRow(transaction.partner,transaction.currency);
    row.totalTransactions+=1;
    if(transaction.hasLocalClickFormat) row.formatTaggedTransactions+=1;
    if(transaction.status==='approved'){
      row.approvedTransactions+=1;
      row.approvedCommission+=transaction.commission;
      if(transaction.hasLocalClickFormat) row.formatTaggedApprovedTransactions+=1;
    }else if(transaction.status==='pending'){
      row.pendingTransactions+=1;
      row.pendingCommission+=transaction.commission;
    }else if(transaction.status==='denied'){
      row.deniedTransactions+=1;
    }else if(transaction.status==='claim'){
      row.claims+=1;
    }else{
      row.otherTransactions+=1;
    }
  }

  return [...grouped.values()].map(row=>{
    row.distinctTaggedClicks=row._clickIds.size;
    row.distinctFunnelSessions=row._sessionIds.size;
    row.tagCoverage=row.totalClicks?row.taggedClicks/row.totalClicks:null;
    row.approvedRevenuePerClick=row.totalClicks?row.approvedCommission/row.totalClicks:null;
    // Network-period commission cannot be attributed to tagged clicks without a verified join.
    row.approvedRevenuePerTaggedClick=null;
    row.approvedConversionRate=row.totalClicks?row.approvedTransactions/row.totalClicks:null;
    row.taggedApprovedConversionRate=null;
    delete row._clickIds;
    delete row._sessionIds;
    return row;
  }).sort((a,b)=>
    b.approvedCommission-a.approvedCommission||
    b.totalClicks-a.totalClicks||
    a.partner.localeCompare(b.partner,'sv')
  );
}

export function aggregateTotals(transactions,clicks){
  const clickIds=new Set();
  const sessionIds=new Set();
  const total={
    currency:'SEK',
    totalClicks:0,
    taggedClicks:0,
    distinctTaggedClicks:0,
    distinctFunnelSessions:0,
    totalTransactions:0,
    approvedTransactions:0,
    pendingTransactions:0,
    deniedTransactions:0,
    claims:0,
    otherTransactions:0,
    matchedTransactions:null,
    formatTaggedTransactions:0,
    matchedApprovedTransactions:null,
    formatTaggedApprovedTransactions:0,
    attributionBasis:'reference_format_only',
    firstPartyMatchStatus:'UNKNOWN',
    approvedCommission:0,
    pendingCommission:0,
    tagCoverage:0,
    approvedRevenuePerClick:0,
    approvedRevenuePerTaggedClick:null,
    approvedConversionRate:0,
    taggedApprovedConversionRate:null,
  };

  for(const click of clicks){
    total.totalClicks+=1;
    if(click.localClickId){
      total.taggedClicks+=1;
      clickIds.add(click.localClickId);
    }
    if(click.localSessionId) sessionIds.add(click.localSessionId);
  }
  for(const transaction of transactions){
    total.totalTransactions+=1;
    if(transaction.hasLocalClickFormat) total.formatTaggedTransactions+=1;
    if(transaction.status==='approved'){
      total.approvedTransactions+=1;
      total.approvedCommission+=transaction.commission;
      if(transaction.hasLocalClickFormat) total.formatTaggedApprovedTransactions+=1;
    }else if(transaction.status==='pending'){
      total.pendingTransactions+=1;
      total.pendingCommission+=transaction.commission;
    }else if(transaction.status==='denied') total.deniedTransactions+=1;
    else if(transaction.status==='claim') total.claims+=1;
    else total.otherTransactions+=1;
  }
  total.distinctTaggedClicks=clickIds.size;
  total.distinctFunnelSessions=sessionIds.size;
  total.tagCoverage=total.totalClicks?total.taggedClicks/total.totalClicks:null;
  total.approvedRevenuePerClick=total.totalClicks?total.approvedCommission/total.totalClicks:null;
  // Keep join-dependent metrics unknown even when tagged network clicks exist.
  total.approvedRevenuePerTaggedClick=null;
  total.approvedConversionRate=total.totalClicks?total.approvedTransactions/total.totalClicks:null;
  total.taggedApprovedConversionRate=null;
  return total;
}

export function toMarkdown(report){
  const money=value=>value==null||!Number.isFinite(value)?'UNKNOWN':new Intl.NumberFormat('sv-SE',{style:'currency',currency:'SEK',maximumFractionDigits:2}).format(value);
  const pct=value=>value==null||!Number.isFinite(value)?'UNKNOWN':new Intl.NumberFormat('sv-SE',{style:'percent',maximumFractionDigits:1}).format(value);
  const t=report.totals;
  const a=report.attributionCoverage;
  const lines=[
    '# Adtraction performance',
    '',
    `Period: ${report.period.from} – ${report.period.to} (${report.period.days} dagar)`,
    '',
    `- Klick hos Adtraction: **${t.totalClicks}**`,
    `- Klick med EPI i lokalt ID-format: **${t.taggedClicks}/${t.totalClicks}** (${pct(t.tagCoverage)})`,
    `- Distinkta referenser i lokalt klick-ID-format: **${t.distinctTaggedClicks}**`,
    `- Distinkta EPI2-referenser i lokalt sessions-ID-format: **${t.distinctFunnelSessions}**`,
    `- Godkända transaktioner: **${t.approvedTransactions}** · ${money(t.approvedCommission)}`,
    `- Väntande transaktioner: **${t.pendingTransactions}** · ${money(t.pendingCommission)}`,
    `- Nekade transaktioner: **${t.deniedTransactions}**`,
    `- Transaktioner med referens i lokalt klick-ID-format: **${t.formatTaggedTransactions}/${t.totalTransactions}**`,
    '- Verifierad förstapartsmatchning: **UNKNOWN**',
    `- Godkänd provision per Adtraction-klick: **${money(t.approvedRevenuePerClick)}**`,
    `- Godkända transaktioner per Adtraction-klick: **${pct(t.approvedConversionRate)}**`,
    '',
    '## EPI-formattäckning efter driftsättning',
    '',
    `- Start: **${a.since}**`,
    `- Klick efter start: **${a.clicks}**`,
    `- Klick med EPI i lokalt ID-format: **${a.taggedClicks}/${a.clicks}** (${pct(a.tagCoverage)})`,
    `- Distinkta EPI2-referenser i lokalt sessions-ID-format: **${a.distinctFunnelSessions}**`,
    `- Signalstatus: **${a.status}**`,
    '',
  ];


  if(report.configuredPartnerSummary){
    const summary=report.configuredPartnerSummary;
    lines.push(
      '## Konfigurerad programstatus',
      '',
      `- Konfigurerade Adtraction-partners: **${summary.configured}**`,
      `- Verifierat aktiva: **${summary.verifiedActive}**`,
      `- Verifierat inaktiva/stängande: **${summary.verifiedInactive}**`,
      `- UNKNOWN: **${summary.unknown}**`,
      '',
      '| Partner | Programstatus | Godkännande | Driftstatus | Aktiva provisionstyper |',
      '| --- | --- | ---: | ---: | ---: |'
    );
    for(const partner of report.configuredPartners||[]){
      lines.push(`| ${partner.name.replace(/\|/g,'/')} | ${partner.status} | ${partner.approvalStatus??'UNKNOWN'} | ${partner.programStatus??'UNKNOWN'} | ${partner.activeCommissions} |`);
    }
    lines.push('');
  }

  if(report.rows.length){
    lines.push(
      '## Partner/program',
      '',
      '| Partner | Klick | Lokalt EPI-format | Godkända | Väntande | Nekade | Godkänd provision | Intäkt/klick |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'
    );
    for(const row of report.rows){
      lines.push(`| ${row.partner.replace(/\|/g,'/')} | ${row.totalClicks} | ${row.taggedClicks} | ${row.approvedTransactions} | ${row.pendingTransactions} | ${row.deniedTransactions} | ${money(row.approvedCommission)} | ${money(row.approvedRevenuePerClick)} |`);
    }
    lines.push('');
  }

  lines.push('Referenserna har endast formatkontrollerats; de har inte matchats mot verifierade förstapartsklick eller trafikursprung. Periodkvoterna använder nätverkets klick och affärer under rapportperioden. Klick och affärer kan härröra från olika tidpunkter; kvoterna är inte en klickkohorts eller sajtbesökares konverteringsgrad.','');
  lines.push('Råa order-ID, klick-ID, EPI/EPI2-värden och andra person- eller transaktionsidentifierare sparas inte i artefakten. Endast aggregerade mätvärden lagras.','');
  return lines.join('\n');
}
