import type { SeatState } from '../api/types';
import { CHAIR_ART_3D, DESK_ART, LAMP_ART_3D, PLANT_ART_3D } from '../pixel/voxelSprites';
import { PixelAvatar } from './PixelAvatar';
import { PixelSprite } from './PixelSprite';

interface TableUnitProps {
  tableId: string;
  left: SeatState[];
  right: SeatState[];
  onSeatClick: (seat: SeatState) => void;
}

/** 一张桌子(像素 3D):左 2 座 + 体素长桌(绿植/台灯)+ 右 2 座,铺在花纹地毯上 */
export function TableUnit({ tableId, left, right, onSeatClick }: TableUnitProps) {
  return (
    <div className="table-unit">
      <div className="seat-col">
        {left.map((seat) => (
          <SeatButton key={seat.id} seat={seat} onClick={onSeatClick} />
        ))}
      </div>

      <div className="desk" aria-label={`${tableId} 桌`}>
        <PixelSprite art={DESK_ART} size={120} className="desk-art" style={{ width: '100%', height: 'auto' }} />
        <div className="desk-plant-wrap">
          <PixelSprite art={PLANT_ART_3D} size={34} className="desk-plant" style={{ width: 34, height: 'auto' }} title="桌面绿植" />
        </div>
        <span className="desk-tag">{tableId} 桌</span>
        <div className="desk-lamp-wrap">
          <PixelSprite art={LAMP_ART_3D} size={38} className="desk-lamp" style={{ width: 36, height: 'auto' }} title="桌面台灯" />
        </div>
      </div>

      <div className="seat-col">
        {right.map((seat) => (
          <SeatButton key={seat.id} seat={seat} onClick={onSeatClick} />
        ))}
      </div>
    </div>
  );
}

function SeatButton({ seat, onClick }: { seat: SeatState; onClick: (seat: SeatState) => void }) {
  const occ = seat.occupied;
  const cls = occ ? `seat occupied${occ.isSelf ? ' self' : ''}` : 'seat available';
  return (
    <button
      type="button"
      className={cls}
      onClick={() => onClick(seat)}
      title={occ ? `${seat.id} · ${occ.isSelf ? '我的座位' : occ.username}` : `空座位 ${seat.id},点击进入自习`}
    >
      <span className="seat-id">{seat.id}</span>
      {occ ? (
        <>
          <PixelAvatar config={occ.avatarConfig} size={46} className="seat-avatar" />
          <span className="seat-name">{occ.isSelf ? '我' : occ.username}</span>
        </>
      ) : (
        <PixelSprite art={CHAIR_ART_3D} size={36} className="seat-chair" style={{ width: 36, height: 'auto' }} />
      )}
    </button>
  );
}
