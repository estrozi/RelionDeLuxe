// Keep the original bound-address host valid for LAN access. A local SSH
// port forward may present a different local port in the browser's Host header.
export function allowedRequestHost(hostHeader,localAddress,remoteAddress,port){
 if(typeof hostHeader!=='string')return false;
 if(hostHeader===`${localAddress}:${port}`)return true;
 const loopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remoteAddress);
 if(!loopback)return false;
 const match=/^(?:localhost|127\.0\.0\.1):([1-9][0-9]{0,4})$/i.exec(hostHeader);
 return !!match&&Number(match[1])<=65535;
}
export function sameRequestOrigin(origin,hostHeader){
 return !origin||origin===`http://${hostHeader}`;
}
