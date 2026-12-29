"""exclusões sincronizadas e pull incremental

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-29 19:10:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '0002'
down_revision: str | None = '0001'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('change_seq', sa.BigInteger(), server_default='0', nullable=False)
        )

    with op.batch_alter_table('items', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('deleted', sa.Boolean(), server_default=sa.false(), nullable=False)
        )
        batch_op.add_column(sa.Column('seq', sa.BigInteger(), server_default='0', nullable=False))
        batch_op.create_index(
            'ix_items_user_collection_seq', ['user_id', 'collection', 'seq'], unique=False
        )

    # Numera os itens que já existem, por usuário, na ordem em que foram gravados.
    conn = op.get_bind()
    items = sa.table(
        'items',
        sa.column('user_id', sa.String()),
        sa.column('collection', sa.String()),
        sa.column('item_id', sa.String()),
        sa.column('updated_at', sa.DateTime()),
        sa.column('seq', sa.BigInteger()),
    )
    users = sa.table('users', sa.column('id', sa.String()), sa.column('change_seq', sa.BigInteger()))
    rows = conn.execute(
        sa.select(items.c.user_id, items.c.collection, items.c.item_id).order_by(
            items.c.user_id, items.c.updated_at, items.c.collection, items.c.item_id
        )
    ).all()
    counters: dict[str, int] = {}
    for user_id, collection, item_id in rows:
        counters[user_id] = counters.get(user_id, 0) + 1
        conn.execute(
            items.update()
            .where(
                items.c.user_id == user_id,
                items.c.collection == collection,
                items.c.item_id == item_id,
            )
            .values(seq=counters[user_id])
        )
    for user_id, last in counters.items():
        conn.execute(users.update().where(users.c.id == user_id).values(change_seq=last))


def downgrade() -> None:
    # As marcas de exclusão não existem no esquema 0001: os itens excluídos saem de vez.
    op.execute("DELETE FROM items WHERE deleted")
    with op.batch_alter_table('items', schema=None) as batch_op:
        batch_op.drop_index('ix_items_user_collection_seq')
        batch_op.drop_column('seq')
        batch_op.drop_column('deleted')

    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('change_seq')
