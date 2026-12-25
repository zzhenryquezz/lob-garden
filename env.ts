import { config } from "dotenv"
import path from "node:path"
import * as v from 'valibot'

config({
    path: path.resolve(import.meta.dirname, '.env')
})

const schema = v.object({
    DOMAIN: v.string(),
    WORKSPACE_DIRECTORY: v.string(),
})

export default v.parse(schema, process.env)
