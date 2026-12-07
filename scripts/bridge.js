import { Geolocation } from '@capacitor/geolocation';
window.apexGps = {
  async start(ok, fail) {
    const permissions = await Geolocation.requestPermissions({permissions:['location']});
    if (permissions.location !== 'granted') throw new Error('Precise location permission required');
    return Geolocation.watchPosition({enableHighAccuracy:true,minimumUpdateInterval:500,interval:1000,timeout:10000,maximumAge:0},(position,error)=>{
      if(error) fail(error);
      else if(position) ok(position);
    });
  },
  stop(id) { return Geolocation.clearWatch({id}); }
};
