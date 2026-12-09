import {test} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {validateDocument} from './content-documents';
const draft=()=>({id:randomUUID(),language:'ka',title:'სატესტო საჯარო წყარო',text:'ბუღალტრული მომსახურების მოცულობა თანხმდება ინდივიდუალურად.',sourceUrl:'https://assist.ge/services/accounting',reviewDue:'2027-01-01'});
test('document evidence accepts bounded multilingual plain text and rejects sensitive or executable input',()=>{
 for(const language of ['ka','en','ru'])assert.equal(validateDocument({...draft(),language}).language,language);
 for(const text of ['<script>alert(1)</script>','client@example.invalid','12345678901','password=private','a'.repeat(16001),'ა'.repeat(11000)])assert.throws(()=>validateDocument({...draft(),text}));
});
test('document metadata requires HTTPS without credentials/private literals/query strings and valid dates',()=>{
 for(const sourceUrl of ['http://assist.ge','https://u:p@assist.ge','https://127.0.0.1/a','https://[::1]/','https://assist.ge/?token=secret','javascript:alert(1)','https://assist.ge/docs/client@example.invalid','https://assist.ge/docs/client%40example.invalid','https://assist.ge/12345678901','https://assist.ge/%zz'])assert.throws(()=>validateDocument({...draft(),sourceUrl}));
 for(const reviewDue of ['2026-02-30','invalid','1999-01-01'])assert.throws(()=>validateDocument({...draft(),reviewDue}));
});
