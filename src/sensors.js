// Demonstration thresholds only; not calibrated for real equipment.
export const sensorDefinitions=[
 {key:'temperature',label:'Temperature',unit:'°C',min:20,max:120,step:1,threshold:85,baseline:62},
 {key:'vibration',label:'Vibration',unit:'mm/s',min:0,max:15,step:0.1,threshold:7.1,baseline:3.2},
 {key:'current',label:'Motor current',unit:'A',min:0,max:40,step:0.5,threshold:28,baseline:16},
 {key:'pressure',label:'Pressure',unit:'bar',min:0,max:12,step:0.1,threshold:9,baseline:6}
];
const presets={'M-02':{temperature:68,vibration:3.4,current:18,pressure:6.2},'M-04':{temperature:55,vibration:2.4,current:14,pressure:5.8},'M-05':{temperature:78,vibration:5.5,current:23,pressure:7.2},'M-06':{temperature:63,vibration:3.1,current:17,pressure:6.1},'M-07':{temperature:49,vibration:1.8,current:10,pressure:5.2},'M-08':{temperature:87,vibration:7.8,current:25,pressure:7.5},'M-09':{temperature:70,vibration:4.4,current:20,pressure:6.5}};
export function sensorReadings(machine){return Object.fromEntries(sensorDefinitions.map(d=>{const saved=machine?.sensors?.[d.key],preset=presets[machine?.id]?.[d.key];return [d.key,typeof saved==='number'&&Number.isFinite(saved)?saved:(preset??d.baseline)]}))}
export function sensorFlags(machine){const readings=sensorReadings(machine);return sensorDefinitions.filter(d=>readings[d.key]>=d.threshold).map(d=>({...d,value:readings[d.key]}))}
