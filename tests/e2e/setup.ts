import { execSync } from "node:child_process";
export default function setup() {
  execSync("rm -rf storage/test && bash scripts/demo-db.sh almehdi_test", { stdio: "pipe" });
}
