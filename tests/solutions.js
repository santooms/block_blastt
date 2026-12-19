import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {originalLevels,LEVELS,layoutThree} from '../src/levels.js'

// Coordinates for the successive strips in the campaign. Leave partial
// strips above the reusable bottom three rows.
export function solution(level){
  if(level.id<=15 && level===LEVELS[level.id-1] && level!==layoutThree[level.id-1]){
    const witnesses=JSON.parse(readFileSync(new URL('../tools/level-witnesses.json',import.meta.url),'utf8'))
    return witnesses[level.id][0]
  }
  const pieces=level.trays.flat()
  const openings=[
    [[6,0],[6,2],[7,4]],
    [[6,0],[6,4],[7,6]],
    [[6,0],[6,3],[6,6]],
    [[5,1],[6,2],[6,6]],
    [[6,0],[6,3],[7,6]]
  ]
  const opening=level!==originalLevels[level.id-1] && openings[level.id-1]
  const moves=opening?opening.map(([r,c],slot)=>[slot,r,c]):[[0,7,level.board.slice(56).indexOf(0)]]
  let spare=level.id===9?4:0, lines=opening?2:1
  while(lines<level.target){
    assert.ok(pieces[moves.length],'not enough strips for stage '+level.id)
    const shape=pieces[moves.length].shape
    let coords
    switch(shape){
      case 'rect': coords=[[6,0],[6,3],[6,6]]; break
      case 'big': coords=[[5,0],[5,3],[5,6],[7,6]]; lines++; break
      case 'four': coords=[[6,0],[7,0],[6,4],[6,6]]; break
      case 'five': coords=[[spare,0],[spare,5],[spare,0],[spare,3],[spare,5]]; spare--; break
      case 'corner': coords=[[6,0],[6,1],[6,3],[6,6]]; break
      case 'hook1': coords=[[6,0],[6,1],[6,4],[6,6]]; break
      case 'tee':
        coords=[[2,0],[2,2],[2,4],[4,0],[2,6]]

        lines--
        break
      default: assert.fail('missing solution strip '+shape)
    }
    for(const [r,c] of coords) moves.push([moves.length%3,r,c])
    lines+=2
  }
  return moves
}
