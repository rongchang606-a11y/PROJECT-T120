import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

let html=await readFile('dist/index.html','utf8')
const script=html.match(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/)
const css=html.match(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)
if(!script||!css)throw new Error('Expected one built script and stylesheet')
const [code,style]=await Promise.all([script[1],css[1]].map(file=>readFile(join('dist',file),'utf8')))
html=html.replace(script[0],()=>'<script type="module">\n'+code.replaceAll('</script','<\\/script')+'\n</script>')
html=html.replace(css[0],()=>'<style>\n'+style+'\n</style>')
await writeFile('dist/T120.html',html)
