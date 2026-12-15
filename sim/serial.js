import {decode,tracker} from './tracking.js'

export function connectGlove(onMode,onAngles,onCount,onIds){
  const button=document.querySelector('#usb')
  const message=document.querySelector('#connection')
  let reader,process
  function calibrate(){
    process=tracker()
    message.textContent='Waiting for data. Hold your hand flat.'
  }
  button.onclick=async()=>{
    if(reader){
      button.disabled=true
      await reader.cancel().catch(()=>{})
      return
    }
    if(!navigator.serial){
      message.textContent='Open this page in Chrome or Edge on a computer to connect via USB.'
      return
    }
    button.disabled=true
    let port,timeout,opened=false
    function watch(){
      clearTimeout(timeout)
      timeout=setTimeout(()=>{
        message.textContent='No data. Check the ESP32-S3 and its firmware.'
        process=tracker()
      },2000)
    }
    try{
      const known=(await navigator.serial.getPorts?.() || []).filter(p=>{
        const info=p.getInfo()
        return info.usbVendorId===0x303a && info.usbProductId===0x1001
      })
      port=known.length===1?known[0]:await navigator.serial.requestPort()
      await port.open({baudRate:115200})
      opened=true
      if(port.getInfo?.().usbVendorId===0x303a){
        await port.setSignals({dataTerminalReady:true,requestToSend:true})
      }
      reader=port.readable.getReader()
      onMode(true)
      button.textContent='Disconnect USB'
      button.disabled=false
      calibrate()
      watch()
      const decoder=new TextDecoder()
      let pending=''
      while(true){
        const {value,done}=await reader.read()
        if(done)break
        const lines=(pending+decoder.decode(value,{stream:true})).split('\n')
        pending=lines.pop()
        if(pending.length>256)pending=''
        for(const raw of lines){
          const line=raw.trim()
          if(/^IDS(?:,(?:70|68|00)){6}$/.test(line)){
            onIds(line.split(',').slice(1))
            continue
          }
          if(line.startsWith('ERR,')){
            watch()
            process=tracker()
            const [,bus,address]=line.split(',')
            message.textContent=address?'Bus '+bus+' · No response from '+address:'Check the I²C wiring.'
            continue
          }
          const packet=decode(line)
          if(!packet)continue
          watch()
          onCount(packet.readings.length)
          const result=process(packet)
          if(!result)continue
          message.textContent=result.status
          if(result.angles)onAngles(result.angles,result.palm)
        }
      }
      message.textContent='USB disconnected.'
    }catch(error){
      message.textContent=error.name==='NotFoundError'?'No port selected.':'USB error. Check the cable and close other serial apps.'
    }finally{
      clearTimeout(timeout)
      reader?.releaseLock()
      reader=null
      if(opened)await port.close().catch(()=>{})
      onMode(false)
      button.textContent='Connect USB'
      button.disabled=false
    }
  }
  return calibrate
}
