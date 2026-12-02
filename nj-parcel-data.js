"use strict";
const SERVICE_URL="https://services2.arcgis.com/XVOqAjTOJ5P6ngMu/arcgis/rest/services/Parcels_Composite_NJ_WM/FeatureServer/0/query";
const clean=(v,max=200)=>String(v??"").trim().slice(0,max);
const sqlText=v=>"'"+String(v).replace(/'/g,"''")+"'";
function buildNJParcelQuery(input={}){
 const p=input.parcelProfile&&typeof input.parcelProfile==="object"?input.parcelProfile:{};
 const state=clean(p.state||input.state,80).toUpperCase().replace(/[^A-Z]/g,"");
 if(state!=="NJ"&&state!=="NEWJERSEY")return{error:"The New Jersey parcel service only supports properties in New Jersey."};
 const county=clean(p.county,100).toUpperCase().replace(/\s+COUNTY\s*$/,"").trim();
 const town=clean(p.municipality,100).toUpperCase().replace(/\\b(TOWNSHIP|TWP|BOROUGH|BORO|CITY|TOWN)\\b/g,"").trim();
 const parcel=clean(p.parcelId,120);
 const address=clean(input.address,300);
 const clauses=[];
 if(parcel){
  const labelled=parcel.match(/(?:BLOCK\s*)?([A-Z0-9.-]+)\s*(?:\/|,|\s+LOT\s+)\s*(?:LOT\s*)?([A-Z0-9.-]+)/i);
  if(labelled){
   clauses.push("PCLBLOCK = "+sqlText(labelled[1].toUpperCase()),"PCLLOT = "+sqlText(labelled[2].toUpperCase()));
  }else{
   if(!/^[A-Z0-9._-]{4,38}$/i.test(parcel))return{error:"Enter an exact parcel PIN, or enter Block and Lot as 'Block 123 Lot 4' or '123/4'."};
   clauses.push("PAMS_PIN = "+sqlText(parcel));
  }
 }else if(address){
  const street=address.split(",")[0].trim();
  if(street.length<5)return{error:"Enter a complete street address or parcel identifier."};
  const addressTokens=street.toUpperCase().replace(/[^A-Z0-9 ]/g," ").split(/\\s+/).filter(Boolean).slice(0,2);\n  if(!addressTokens.length)return{error:"Enter a complete street address or parcel identifier."};\n  addressTokens.forEach(token=>clauses.push("UPPER(ST_ADDRESS) LIKE "+sqlText("%"+token+"%")));
  if(town)clauses.push("UPPER(MUN_NAME) LIKE "+sqlText("%"+town.replace(/[^A-Z0-9 ]/g,"")+"%"));
  if(county)clauses.push("UPPER(COUNTY) LIKE "+sqlText("%"+county.replace(/[^A-Z0-9 ]/g,"")+"%"));
 }else return{error:"Enter a parcel PIN, Block and Lot, or property street address."};
 if(town&&!clauses.some(x=>x.startsWith("UPPER(MUN_NAME)")))clauses.push("UPPER(MUN_NAME) LIKE "+sqlText("%"+town.replace(/[^A-Z0-9 ]/g,"")+"%"));
 if(county&&!clauses.some(x=>x.startsWith("UPPER(COUNTY)")))clauses.push("UPPER(COUNTY) LIKE "+sqlText("%"+county.replace(/[^A-Z0-9 ]/g,"")+"%"));
 const params=new URLSearchParams({where:clauses.join(" AND "),outFields:"PAMS_PIN,PCL_MUN,PCLBLOCK,PCLLOT,PCLQCODE,PCLLASTUPD,COUNTY,MUN_NAME,PROP_LOC,ST_ADDRESS,CITY_STATE,ZIP_CODE,LAND_VAL,IMPRVT_VAL,NET_VALUE,LAST_YR_TX,BLDG_DESC,LAND_DESC,CALC_ACRE,DEED_BOOK,DEED_PAGE,DEED_DATE,YR_CONSTR,SALES_CODE,SALE_PRICE,DWELL,COMM_DWELL,PCL_PBDATE",returnGeometry:"false",resultRecordCount:"10",f:"json"});
 return{url:SERVICE_URL+"?"+params.toString(),where:clauses.join(" AND "),searchMode:parcel?(clauses.some(x=>x.startsWith("PCLBLOCK"))?"block_lot":"exact_pin"):"street_address"};
}
function normalizeNJParcelFeatures(features){
 return(Array.isArray(features)?features:[]).slice(0,10).map(f=>{
  const a=f&&f.attributes&&typeof f.attributes==="object"?f.attributes:{};
  const out={};for(const k of ["PAMS_PIN","PCL_MUN","PCLBLOCK","PCLLOT","PCLQCODE","PCLLASTUPD","COUNTY","MUN_NAME","PROP_LOC","ST_ADDRESS","CITY_STATE","ZIP_CODE","LAND_VAL","IMPRVT_VAL","NET_VALUE","LAST_YR_TX","BLDG_DESC","LAND_DESC","CALC_ACRE","DEED_BOOK","DEED_PAGE","DEED_DATE","YR_CONSTR","SALES_CODE","SALE_PRICE","DWELL","COMM_DWELL","PCL_PBDATE"])out[k]=a[k]??null;
  return out;
 });
}
module.exports={SERVICE_URL,buildNJParcelQuery,normalizeNJParcelFeatures};
