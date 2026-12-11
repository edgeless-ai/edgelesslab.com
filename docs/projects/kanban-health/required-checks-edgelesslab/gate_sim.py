import json,sys
sys.path.insert(0,'/Users/djm/.hermes/hermes-agent')
from hermes_cli import kanban_pr_acceptance as k
PR="https://github.com/edgeless-ai/edgelesslab.com/pull/121"
live=k.collect_acceptance(PR,PR,None)
print("LIVE:",json.dumps({x:live.get(x) for x in("ok","classification","head_sha","required","detail")}))
orig=k._api
def patched(endpoint,**kw):
    if endpoint.startswith("repos/edgeless-ai/edgelesslab.com/rules/branches/"):
        return [[{"type":"required_status_checks","parameters":{"required_status_checks":[
            {"context":"frontend-tests","integration_id":15368},{"context":"e2e-tests","integration_id":15368}]}}]]
    return orig(endpoint,**kw)
k._api=patched
sim=k.collect_acceptance(PR,PR,None)
print("SIMULATED-RULESET:",json.dumps(sim))
