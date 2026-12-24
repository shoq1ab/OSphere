import {pbkdf2, randomBytes} from 'node:crypto';
import {promisify} from 'node:util';

export const PIN_ITERATIONS=600000;
const derive=promisify(pbkdf2);

export async function makePinVerifier(pin){
 if(typeof pin!=='string'||!/^\d{4,12}$/.test(pin))throw Error('Choose a PIN with 4–12 digits');
 const salt=randomBytes(16);
 const digest=await derive(pin,salt,PIN_ITERATIONS,32,'sha256');
 return {salt:salt.toString('hex'),digest:digest.toString('hex'),iterations:PIN_ITERATIONS};
}

export function validatePinVerifier(value){
 if(!value||typeof value.salt!=='string'||!/^[a-f0-9]{32}$/.test(value.salt)||
    typeof value.digest!=='string'||!/^[a-f0-9]{64}$/.test(value.digest)||value.iterations!==PIN_ITERATIONS){
  throw Error('Set and confirm the Adult PIN before saving profiles');
 }
 return {salt:value.salt,digest:value.digest,iterations:value.iterations};
}
