"""Local league extrapolation. Use only centres in the current training split."""
from statistics import median

def gap_model(centres):
    transitions = {}
    for (h,t),v in centres.items():
        if (h,t-1) in centres and centres[h,t-1]>v:
            transitions.setdefault(t,[]).append(centres[h,t-1]-v)
    fallback = round(median([v for vs in transitions.values() for v in vs]))
    def prediction(host,base,tier,legacy=False):
        prev = centres.get((host,base-1),0)-centres[host,base]
        local = min(180,max(65,prev)) if prev>0 else fallback
        value = centres[host,base]
        for t in range(base+1,tier+1):
            sample = transitions.get(t,[])
            if legacy or t>4 or len(sample)<5:
                step = local
            else:
                # Shrink the observed median toward five prior associations.
                step = (len(sample)*median(sample)+5*local)/(len(sample)+5)
            value -= step
        return round(max(500,value))
    return prediction
