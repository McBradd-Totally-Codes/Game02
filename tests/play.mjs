import { voyage } from './crew.mjs'

await voyage(process.argv[2] || 'http://localhost:8000/', 2, 'chart')
