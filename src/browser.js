import {mount} from './main.js'
import {createPlatform} from './platform.js'

const platform=createPlatform()
mount(document.querySelector('#app'),platform)
platform.registerOffline()
