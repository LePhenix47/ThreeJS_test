/*
Perspective                     Orthographic
[ a  0  b  0 ]                  [ a  0  0  d ]
[ 0  c  e  0 ]                  [ 0  c  0  f ]
[ 0  0  g  h ]                  [ 0  0  g  h ]
[ 0  0 -1  0 ]  ← w = -z        [ 0  0  0  1 ]  ← w = 1
*/
bool isPerspective() {
    return projectionMatrix[3][3] == 0.0;
}