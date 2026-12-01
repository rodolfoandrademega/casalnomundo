const {test}=require('node:test');const assert=require('node:assert/strict');const api=require('../contact-links');
test('Brazil is the default country while explicit international numbers and empty values are preserved',()=>{
 for(const [input,expected] of [['8','+55 8'],['(83) 98209-1244','+55 (83) 98209-1244'],['5583982091244','+5583982091244'],['+55 83 982091244','+55 83 982091244'],['+1 212 555 1234','+1 212 555 1234'],['','']])assert.equal(api.defaultBrazilPhone(input),expected);
 assert.equal(api.whatsapp(api.defaultBrazilPhone('83982091244')),'https://wa.me/5583982091244');
 const input={value:'83',selectionStart:1,selectionEnd:1,setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end;}};api.preparePhoneInput(input);assert.equal(input.value,'+55 83');assert.equal(input.selectionStart,5);api.preparePhoneInput(input);assert.equal(input.value,'+55 83');
});
