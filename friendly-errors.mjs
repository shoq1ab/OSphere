/* Plain-language explanations for raw LG CLI, network and build errors.
 * Pure module: no TV, network or file access. Every rule gives a short title,
 * one sentence on what happened and the steps a non-technical TV owner can take. */

const RULES=[
 {code:'CANCELLED',test:/operation cancelled|TASK_CANCELLED/i,
  title:'Stopped',message:'You cancelled this step.',
  steps:['If an install had started, look at the TV’s app list before trying again.']},
 {code:'BUSY',test:/another task is (active|running)|already in progress|batch audit already running/i,
  title:'Another step is still running',message:'OSphere does one TV task at a time.',
  steps:['Wait for the current task to finish, or choose Cancel current task at the top of the page.']},
 {code:'CLI_MISSING',test:/could not find ares-|ares-[a-z-]+: (command )?not found|spawn ares-[a-z-]+ ENOENT|LG (developer tools|CLI) (are |is )?(unavailable|not ready)|Install LG CLI/i,
  title:'LG’s developer tools are not installed',message:'OSphere needs LG’s free webOS command-line tools to build and install the app.',
  steps:['Open a terminal (PowerShell on Windows, Terminal on Mac).','Run: npm install -g @webos-tools/cli','Close and reopen the terminal, then restart OSphere Local Control.','Select Check again in the setup wizard.']},
 {code:'NPM_PERMISSION',test:/EACCES|permission denied/i,
  title:'Your computer blocked the install',message:'npm did not have permission to install LG’s tools globally.',
  steps:['On a Mac, follow the “EACCES permission denied” fix in App Hub & setup → Install LG tools.','On Windows, open PowerShell normally (not as another user) and run the install again.']},
 {code:'NO_LAN',test:/No active private IPv4 LAN adapter/i,
  title:'This computer is not on your home network',message:'OSphere could not find a Wi-Fi or Ethernet connection on a home network.',
  steps:['Connect this computer to the same Wi-Fi or router as the TV.','Turn off VPN apps, which can hide the TV, then search again.']},
 {code:'BAD_IP',test:/private IPv4|valid private IPv4|Invalid private IPv4/i,
  title:'That doesn’t look like a TV address',message:'TV addresses on a home network look like 192.168.1.42, 10.0.0.15 or 172.16.0.8.',
  steps:['On the TV, open Settings → All Settings → General (or Connection) → Network → your connection, and read the IP Address.','Type the four numbers with dots between them.']},
 {code:'MULTIPLE_CONNECTIONS',test:/More than one developer connection/i,
  title:'Two saved connections point at this TV',message:'OSphere can’t tell which LG developer connection to use.',
  steps:['Open App Hub & setup → Developer connection help → Find my developer connections.','Test each one and save the one that works.']},
 {code:'NOT_PAIRED',test:/No verified developer connection|No matched device|do not match the selected TV|does not match the selected TV|Invalid device name|select the developer connection that matches/i,
  title:'This computer isn’t paired with the TV yet',message:'There’s no working Developer Mode connection saved for this TV.',
  steps:['On the TV, open the Developer Mode app and turn on Key Server.','In the setup wizard, type the passphrase shown on the TV and select Pair.']},
 {code:'KEY_REJECTED',test:/All configured authentication methods failed|authentication failed|Could not retrieve the developer key|Encrypted private (OpenSSH )?key|privateKey|passphrase is (wrong|incorrect)|Invalid passphrase|did not accept the connection/i,
  title:'The TV didn’t accept the pairing key',message:'The passphrase was wrong, Key Server was off, or the key changed after Developer Mode was turned off and on.',
  steps:['On the TV, open the Developer Mode app and turn Key Server ON.','Type the passphrase exactly as shown (it is case-sensitive: capital letters and numbers).','Select Pair again.']},
 {code:'TV_REFUSED',test:/ECONNREFUSED|Connection refused/i,
  title:'The TV said no to the connection',message:'The TV is on the network, but Developer Mode isn’t answering. Usually the Developer Mode session ended or the TV restarted.',
  steps:['On the TV, open the Developer Mode app and check that Dev Mode Status is ON.','If it shows OFF, sign in and turn it on again (the TV restarts), then pair again.','Make sure the IP address in My TVs matches the TV’s current address.']},
 {code:'TV_UNREACHABLE',test:/ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|EHOSTDOWN|Timed out while waiting for handshake|Port 9922 did not respond|did not respond|Neither webOS control port responded|Command timed out|Audit timed out|timed out/i,
  title:'Can’t reach the TV',message:'The TV didn’t answer in time. It may be off, asleep, on a different network, or its IP address changed.',
  steps:['Turn the TV on with the remote and keep it on the home screen.','Check that this computer and the TV are on the same Wi-Fi or router.','Compare the TV’s IP address (Settings → Network) with the one in My TVs.','If you use Developer Mode, open its app on the TV and confirm Dev Mode Status is ON.']},
 {code:'TV_STORAGE_FULL',test:/ENOSPC|not enough (space|storage)|DEVICE_DISK_FULL|insufficient (space|storage)|No space left/i,
  title:'The TV is out of space',message:'The TV doesn’t have room for the app package.',
  steps:['Remove an app you don’t use from the TV’s app list.','Install again.']},
 {code:'INSTALL_FAILED',test:/FAILED_IPKG_INSTALL|INSTALL_FAILED|Installation failed|Failed to install|ares-install exited/i,
  title:'The TV refused the install',message:'The package reached the TV but webOS didn’t install it.',
  steps:['Restart the TV (unplug it for 30 seconds), open Developer Mode and check the session is ON.','Build the package again, then install.','If it keeps failing, remove the old OSphere Home from the TV app list and install again.']},
 {code:'BUILD_STALE',test:/Build (this TV’s|it) (current design|again)|saved design changed|launcher package changed|review its package/i,
  title:'Build the app again first',message:'The design changed, or OSphere was restarted, since the last build.',
  steps:['Select Build OSphere Home, then install the new package.']},
 {code:'KIDS_APP_UNVERIFIED',test:/Kids app is not verified/i,
  title:'A Kids app needs a fresh TV scan',message:'One of the apps approved for Kids wasn’t found in the latest scan of this TV.',
  steps:['Open Overview and select Scan TV.','Or remove that app from Design Home → Household profiles → Apps allowed in Kids.','Build again.']},
 {code:'ARTWORK_MISSING',test:/artwork cache is missing|Featured artwork did not match/i,
  title:'Jellyfin artwork needs a refresh',message:'The banner artwork saved for this TV is missing or out of date.',
  steps:['Open Design Home → Jellyfin and select Refresh media.','Build again.']},
 {code:'BUILD_FAILED',test:/No launcher IPK was produced|ares-package exited|Empty launcher asset/i,
  title:'The app package couldn’t be built',message:'LG’s packaging tool didn’t produce an app file.',
  steps:['Run the computer checks in the setup wizard and fix anything marked.','Close other copies of OSphere Local Control and try again.','If you edited files in the launcher folder, restore them from the release.']},
 {code:'TV_NOT_REGISTERED',test:/not registered|Choose a (registered )?TV|Select a registered TV|TV not found|Unknown TV/i,
  title:'Choose a TV first',message:'OSphere needs to know which TV you mean.',
  steps:['Pick a TV in Current TV at the top of the page, or add one in step 2 of the setup wizard.']},
 {code:'TV_ALREADY_ADDED',test:/already registered/i,
  title:'That TV is already added',message:'A TV with this IP address is already in My TVs.',
  steps:['Pick it in Current TV at the top of the page.']},
 {code:'CONFIRM_REQUIRED',test:/confirmation required|Confirm the app and the selected TV/i,
  title:'Please confirm first',message:'Installing changes the TV, so OSphere asks you to confirm.',
  steps:['Tick the confirmation box, then try again.']},
];

const MAX_RAW=600;
/** Remove anything that looks like a key, passphrase or token before showing raw output. */
export function redact(text){
 return String(text??'')
  .replace(/(passphrase|token|sessionToken|password|key)(["'\s:=]+)[A-Za-z0-9+/=_-]{6,}/gi,'$1$2[hidden]')
  .replace(/-----BEGIN[\s\S]*?-----END[^-]*-----/g,'[hidden key]')
  .slice(-MAX_RAW);
}

/** Explain a raw error string. Returns null when no rule matches. */
export function explainError(raw){
 const text=String(raw?.message??raw??'');
 if(!text.trim())return null;
 const rule=RULES.find(entry=>entry.test.test(text));
 if(!rule)return null;
 return {code:rule.code,title:rule.title,message:rule.message,steps:[...rule.steps]};
}

/** Always returns an explanation; unknown errors get a generic next step plus redacted detail. */
export function describeFailure(raw){
 const known=explainError(raw);
 const detail=redact(raw?.message??raw);
 if(known)return {...known,detail};
 return {code:'UNKNOWN',title:'Something went wrong',message:'OSphere couldn’t finish this step.',
  steps:['Check that the TV is on and connected to the same network.','Try the step again.','If it still fails, run the computer checks in the setup wizard.'],detail};
}

/** One-line fix for appending to an existing error message. */
export function nextStepText(raw){
 const known=explainError(raw);
 return known?known.title+'. '+known.steps.join(' '):'';
}

export const ERROR_CODES=RULES.map(rule=>rule.code);
