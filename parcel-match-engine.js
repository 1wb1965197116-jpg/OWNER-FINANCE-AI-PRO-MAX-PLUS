"use strict";
(function(root){
 const clean=(v,max=300)=>String(v??"").trim().slice(0,max);
 const normalizeParcelText=v=>String(v??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 function normalizeParcelProfile(value){const v=value&&typeof value==="object"?value:{};return{county:clean(v.county,120),state:clean(v.state,80),municipality:clean(v.municipality,120),parcelId:clean(v.parcelId,120),legalDescription:clean(v.legalDescription,1200),sourceRecordNumber:clean(v.sourceRecordNumber,160),ownerNote:clean(v.ownerNote,1000)}}
 function compareParcelReferences(profile,sourceText,sourceMeta={}){const p=normalizeParcelProfile(profile),text=normalizeParcelText(sourceText),matches=[],checked=[];const add=(label,value,min=1)=>{const token=normalizeParcelText(value);if(token.length<min)return;checked.push(label);if(text.includes(token))matches.push(label)};add("Parcel/APN",p.parcelId,4);add("Property address",sourceMeta.address,10);add("County",p.county,3);add("Municipality",p.municipality,3);add("State",p.state,2);const strong=matches.includes("Parcel/APN")||matches.includes("Property address");return{status:strong?"possible_text_match":checked.length?"no_identifier_match_found":"insufficient_identifiers",checkedIdentifiers:checked,matchedIdentifiers:matches,sourceUrl:clean(sourceMeta.url,1000),sourceTitle:clean(sourceMeta.title,300),checkedAt:new Date().toISOString(),recordType:"retrieved_webpage_text",verificationStatus:"unverified",notice:"This is a literal text-presence check only. A match does not prove parcel identity, record authenticity, current status, ownership, title, lien status or agency authority. A no-match can occur when a portal hides records behind forms, scripts, logins or PDFs."}}
 function getKnownOfficialSources(profile){
  const p=normalizeParcelProfile(profile),state=normalizeParcelText(p.state),county=normalizeParcelText(p.county),town=normalizeParcelText(p.municipality),rows=[];
  const add=(category,title,url,description)=>rows.push({category,title,url,description,domain:(new URL(url)).hostname.toLowerCase(),authoritySignal:"Curated government portal link for this jurisdiction; confirm agency scope, parcel identity and record currency",sourceStatus:"official_portal_directory_entry",verificationStatus:"unverified_source_link"});
  if(state==="NJ"||state==="NEWJERSEY"){
   add("tax_assessor_parcel","New Jersey Property Explorer","https://nj.gov/transparency/property/","State property explorer; annual tax-list data may not reflect changes after the January filing.");
   if(/^OCEAN(COUNTY)?(NJ)?$/.test(county)){
    add("deed_recorder_title","Ocean County Clerk — Official Records Public Search","https://sng.co.ocean.nj.us/publicsearch/","Search land-record indexes by parcel, town, lot/block, document type and related fields. Portal records are described by the Clerk as unofficial; obtain certified copies when required.");
    add("tax_assessor_parcel","Ocean County Board of Taxation — Tax List Search","https://tax.co.ocean.nj.us/frmTaxBoardTaxListSearch","Search assessment list by municipality, block, lot, qualifier, property class or location.");
    add("comparable_sales","Ocean County Board of Taxation — SR1A Sales Search","https://tax.co.ocean.nj.us/frmTaxBoardSR1ASearch","Search reported sales by municipality, block, lot, date range and sale price.");
    add("parcel_gis","Ocean County Planning — GIS & Parcel Data","https://planning.co.ocean.nj.us/frmDMGeographic","County GIS information, parcel datasets and mapping resources; not a title or boundary survey.");
   }
   if(town.includes("JACKSON")){
    add("tax_assessor_parcel","Jackson Township — Municipal Tax Assessor","https://www.jacksontwpnj.net/190/Municipal-Tax-Assessor","Municipal assessor information and contacts for block/lot and assessment questions.");
    add("tax_collector","Jackson Township — Tax Collector & Tax Sale","https://www.jacksontwpnj.net/192/Tax-Collector","Municipal tax collection, delinquency, redemption and tax-sale information; request current payoff/redemption figures from the Tax Collector.");
    add("zoning_permits_code","Jackson Township — Planning & Zoning","https://www.jacksontwpnj.net/171/Planning-Zoning","Zoning inquiries, permit links, zoning maps and planning resources.");
    add("permits_inspections","Jackson Township — Construction & Inspection","https://jacksontwpnj.net/167/Construction-Inspection","Permit status, inspections and live property permit information through the township portal.");
   }
  }
  return rows;
 }
 const api={normalizeParcelProfile,normalizeParcelText,compareParcelReferences,getKnownOfficialSources};if(typeof module!=="undefined"&&module.exports)module.exports=api;if(root)root.OwnerFinanceParcelMatch=api;
})(typeof globalThis!=="undefined"?globalThis:this);
