'use strict';
(function(root){
 const states={'AL':'Alabama','AK':'Alaska','AZ':'Arizona','AR':'Arkansas','CA':'California','CO':'Colorado','CT':'Connecticut','DE':'Delaware','FL':'Florida','GA':'Georgia','HI':'Hawaii','ID':'Idaho','IL':'Illinois','IN':'Indiana','IA':'Iowa','KS':'Kansas','KY':'Kentucky','LA':'Louisiana','ME':'Maine','MD':'Maryland','MA':'Massachusetts','MI':'Michigan','MN':'Minnesota','MS':'Mississippi','MO':'Missouri','MT':'Montana','NE':'Nebraska','NV':'Nevada','NH':'New Hampshire','NJ':'New Jersey','NM':'New Mexico','NY':'New York','NC':'North Carolina','ND':'North Dakota','OH':'Ohio','OK':'Oklahoma','OR':'Oregon','PA':'Pennsylvania','RI':'Rhode Island','SC':'South Carolina','SD':'South Dakota','TN':'Tennessee','TX':'Texas','UT':'Utah','VT':'Vermont','VA':'Virginia','WA':'Washington','WV':'West Virginia','WI':'Wisconsin','WY':'Wyoming'};
 const nj=[
  {category:'Licensing board',label:'New Jersey Real Estate Commission',url:'https://www.nj.gov/dobi/division_rec/',reviewed:'2026-12-14'},
  {category:'License lookup',label:'Real estate licensee search',url:'https://www.nj.gov/dobi/division_rec/licensing/online_Instructions/licSearch.html',reviewed:'2026-12-14'},
  {category:'Statute',label:'P.L. 2023, c. 93: flood notifications',url:'https://pub.njleg.state.nj.us/Bills/2022/PL23/93_.HTM',reviewed:'2026-12-14'},
  {category:'Rental laws, rules and forms',label:'Department of Community Affairs landlord-tenant library',url:'https://www.nj.gov/dca/divisions/codes/offices/landlord_tenant_information.html',reviewed:'2026-12-14'}
 ];
 function lookup(code){const name=states[code];if(!name)return null;return {code,name,status:code==='NJ'?'partial':'not researched',sources:code==='NJ'?nj.map(x=>({...x})):[],notice:'Sources are incomplete and may have changed. Verify current law, forms, local rules, applicability and effective dates with qualified local counsel. This directory is not legal advice or a compliance determination.'}}
 function all(){return Object.keys(states).map(lookup)}
 const api={all,lookup};if(typeof module!=='undefined'&&module.exports)module.exports=api;if(root)root.OwnerFinanceStateSources=api;
})(typeof window!=='undefined'?window:globalThis);
