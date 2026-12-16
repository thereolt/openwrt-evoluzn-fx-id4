'use strict';
'require baseclass';
'require rpc';

var callFxid4Status = rpc.declare({
	object: 'fxid4',
	method: 'status',
	params: [ 'fresh' ]
});

function renderSignalBars(bars) {
	var heights = [ 4, 6, 9, 11, 14 ];
	return E('span', { 'class': 'fx-sig-bars', 'title': (bars || 0) + ' / 5' },
		heights.map(function(h, idx) {
			return E('span', {
				'class': 'fx-sig-bar' + ((idx < (bars || 0)) ? ' on' : ''),
				'style': 'height:' + h + 'px'
			});
		})
	);
}

return baseclass.extend({
	title: _('FX-ID4 Hardware'),

	load: function() {
		return L.resolveDefault(callFxid4Status(false), null);
	},

	render: function(st) {
		if (!st)
			return null;

		var wanUp = st.wan_net && st.wan_net.up;
		var lteUp = st.lte_net && st.lte_net.up;
		var uplinkDot = wanUp ? 'fx-dot wan' : (lteUp ? 'fx-dot ok' : 'fx-dot err');
		var uplinkTitle = wanUp
			? '%s (%s)'.format(_('Ethernet'), st.wan_net.device || st.wan_device || 'wan')
			: (lteUp ? '%s (usb0)'.format(_('LTE')) : _('Offline'));
		var uplinkSub = wanUp
			? '%s · %s'.format(st.wan_net.ipv4 || '-', _('Priority route (metric 10)'))
			: (lteUp ? '%s · %s'.format(st.lte_net.ipv4 || '-', _('Cellular fallback (metric 20)')) : _('No default route'));

		var modem = st.modem || {};
		var modemTitle = !modem.present ? _('Not Detected')
			: (modem.dbm != null ? '%d dBm'.format(modem.dbm) : _('No Signal'));
		var modemSub = !modem.present ? '/dev/ttyACM0 absent'
			: 'SIM %s · %s%s'.format(
				modem.sim || '-',
				modem.operator ? modem.operator + ' · ' : '',
				modem.band ? 'Band ' + modem.band : (modem.reg_text || '-')
			);

		var stateText = {
			'wan': _('WAN Active'),
			'lan': _('LAN Bridged'),
			'probing': _('Detecting...'),
			'unplugged': _('Unplugged')
		}[st.lan1_state] || st.lan1_state;

		var stateDot = (st.lan1_state == 'wan') ? 'fx-dot wan'
			: (st.lan1_state == 'lan') ? 'fx-dot ok'
			: (st.lan1_state == 'probing') ? 'fx-dot warn'
			: 'fx-dot';

		var modeShort = { 'auto': 'Auto', 'wan': 'Force WAN', 'lan': 'Force LAN' }[st.lan1_mode] || st.lan1_mode;

		var ports = (st.ports || []).filter(function(p) {
			return p.name != 'wan' || p.carrier || st.wan_device == 'wan';
		});

		var cells = [
			E('div', { 'class': 'fx-telemetry-cell' }, [
				E('div', { 'class': 'fx-t-label' }, _('Uplink')),
				E('div', { 'class': 'fx-t-val' }, [
					E('span', { 'class': uplinkDot }),
					E('span', {}, uplinkTitle)
				]),
				E('div', { 'class': 'fx-t-sub' }, uplinkSub)
			])
		];

		if (st.lte_enabled) {
			cells.push(E('div', { 'class': 'fx-telemetry-cell' }, [
				E('div', { 'class': 'fx-t-label' }, _('LTE Modem')),
				E('div', { 'class': 'fx-t-val' }, [
					renderSignalBars(modem.bars),
					E('span', {}, modemTitle)
				]),
				E('div', { 'class': 'fx-t-sub' }, modemSub)
			]));
		}

		cells.push(E('div', { 'class': 'fx-telemetry-cell' }, [
			E('div', { 'class': 'fx-t-label' }, _('LAN1 Combo Port')),
			E('div', { 'class': 'fx-t-val' }, [
				E('span', { 'class': stateDot }),
				E('span', {}, '%s (%s)'.format(stateText, modeShort))
			]),
			E('div', { 'class': 'fx-t-sub' }, [
				E('a', { 'href': L.url('admin/network/fxid4') }, _('Port & modem settings'))
			])
		]));

		return E('div', { 'class': 'fx-hw-panel' }, [
			E('div', { 'class': 'fx-telemetry-row' + (st.lte_enabled ? '' : ' cols-2') }, cells),
			E('div', { 'class': 'fx-ports-strip' }, ports.map(function(p) {
				var isWan = (p.role == 'wan');
				var dotCls = 'fx-dot' + (p.carrier ? (isWan ? ' wan' : ' ok') : '');
				var speed = p.carrier ? ((p.speed ? p.speed + 'M' : 'UP') + (p.duplex == 'full' ? ' FD' : '')) : 'Down';
				var role = isWan ? 'WAN' : (p.role == 'lan' ? 'LAN' : '-');
				return E('div', { 'class': 'fx-port-cell' + (isWan ? ' is-wan' : '') }, [
					E('div', { 'class': 'fx-port-top' }, [
						E('span', {}, p.name.toUpperCase()),
						E('span', { 'class': dotCls })
					]),
					E('div', { 'class': 'fx-port-meta' }, '%s · %s'.format(speed, role))
				]);
			}))
		]);
	}
});
