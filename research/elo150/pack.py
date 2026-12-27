"""Private adapter for dated regional pack builders. Never edits a save."""
import csv
from datetime import date
from pathlib import Path

def staged_peers():
    with Path(__file__).with_name('openings.csv').open() as f:
        return {(r['start'],r['id'],r['competition'],r['group']):int(r['estimate'])
                for r in csv.DictReader(f) if r['method']=='staged'}

def opening_club(peers, club, *, start, competition, group, known_by, source):
    """Join an independently verified membership to its exact provisional pool."""
    key = (start,club['id'],competition,group)
    if key not in peers or club.get('placeholder'):
        return club
    if not source or not known_by or date.fromisoformat(known_by)>date.fromisoformat(start):
        raise ValueError('Missing or late membership evidence')
    # Preserve original dated Elo and explicit estimates from the pack builder.
    if club.get('elo') is not None or club.get('estimate') is not None:
        return dict(club,expansionPrior='peer-v1')
    return dict(club,estimate=peers[key],expansionPrior='peer-v1')
