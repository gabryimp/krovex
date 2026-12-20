using System.Runtime.InteropServices;

namespace Krovex.Helper.Engine;

/// <summary>
/// Safe, dynamic native interop wrapper for NVIDIA nvapi64.dll.
/// Supports physical GPU temperature, fan RPM reading, and real fan speed control
/// (modern ClientFanCoolers API for RTX 20/30/40/50 + legacy SetCoolerLevels fallback)
/// with automatic driver-default restore and zero crash on non-NVIDIA systems.
/// </summary>
public sealed class NvApiInterop : IDisposable
{
    private const uint ID_Initialize = 0x0150E828;
    private const uint ID_EnumPhysicalGPUs = 0xE5AC921F;
    private const uint ID_GetTachReading = 0x5F608315;
    private const uint ID_GetThermalSettings = 0xE3640A56;
    private const uint ID_GetCoolerSettings = 0xDA141340;
    private const uint ID_SetCoolerLevels = 0x891FA0AE;
    private const uint ID_ClientFanCoolersGetControl = 0x814B209F;
    private const uint ID_ClientFanCoolersSetControl = 0xA58971A5;

    private const uint MAX_PHYSICAL_GPUS = 64;
    private const uint MAX_THERMAL_SENSORS = 3;
    private const uint MAX_COOLERS = 20;
    private const uint MAX_FAN_COOLERS = 32;

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate IntPtr QueryInterfaceDelegate(uint id);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int InitializeDelegate();

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int EnumPhysicalGPUsDelegate([Out] IntPtr[] handles, out int count);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int GetTachReadingDelegate(IntPtr gpuHandle, out int rpm);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int GetThermalSettingsDelegate(IntPtr gpuHandle, int sensorIndex, ref ThermalSettingsV2 settings);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int GetCoolerSettingsDelegate(IntPtr gpuHandle, int coolerIndex, ref CoolerSettingsV4 settings);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int SetCoolerLevelsDelegate(IntPtr gpuHandle, int coolerIndex, ref CoolerLevelsV1 levels);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int ClientFanCoolersGetControlDelegate(IntPtr gpuHandle, ref FanCoolersControlV1 control);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int ClientFanCoolersSetControlDelegate(IntPtr gpuHandle, ref FanCoolersControlV1 control);

    [StructLayout(LayoutKind.Sequential)]
    private struct ThermalSensor
    {
        public int Controller;
        public int DefaultMinTemp;
        public int DefaultMaxTemp;
        public int CurrentTemp;
        public int Target;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ThermalSettingsV2
    {
        public uint Version;
        public uint Count;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = (int)MAX_THERMAL_SENSORS)]
        public ThermalSensor[] Sensor;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct CoolerInfo
    {
        public int Type;
        public int Controller;
        public int DefaultMin;
        public int DefaultMax;
        public int CurrentMin;
        public int CurrentMax;
        public int CurrentLevel;
        public int DefaultPolicy;
        public int CurrentPolicy;
        public int Target;
        public int ControlType;
        public int Active;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct CoolerSettingsV4
    {
        public uint Version;
        public uint Count;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = (int)MAX_COOLERS)]
        public CoolerInfo[] Cooler;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct CoolerLevelEntry
    {
        public int Level;
        public int Policy;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct CoolerLevelsV1
    {
        public uint Version;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = (int)MAX_COOLERS)]
        public CoolerLevelEntry[] Cooler;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct FanCoolerControlEntry
    {
        public uint CoolerId;
        public uint Level;
        public uint ControlMode; // 0 = auto, 1 = manual
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 8)]
        public uint[] Reserved;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct FanCoolersControlV1
    {
        public uint Version;
        public uint Reserved;
        public uint Count;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 8)]
        public uint[] ReservedArray;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = (int)MAX_FAN_COOLERS)]
        public FanCoolerControlEntry[] Items;
    }

    private IntPtr _libHandle;
    private IntPtr _gpuHandle;
    private int _coolerCount;
    private int _modernFanCount;
    private uint[] _modernCoolerIds = [];

    private GetTachReadingDelegate? _getTach;
    private GetThermalSettingsDelegate? _getThermal;
    private GetCoolerSettingsDelegate? _getCoolers;
    private SetCoolerLevelsDelegate? _setCoolers;
    private ClientFanCoolersGetControlDelegate? _getModernFans;
    private ClientFanCoolersSetControlDelegate? _setModernFans;

    public bool IsAvailable { get; private set; }
    public bool SupportsFanControl => IsAvailable && (_modernFanCount > 0 || _coolerCount > 0);
    public int FanCount => _modernFanCount > 0 ? _modernFanCount : _coolerCount;
    public string ApiLabel => _modernFanCount > 0
        ? "NVAPI ClientFanCoolers (Live)"
        : _coolerCount > 0
            ? "NVAPI CoolerLevels (Live)"
            : IsAvailable
                ? "NVAPI Telemetry"
                : "Unavailable";

    private static uint MakeVersion<T>(int ver) => (uint)(Marshal.SizeOf<T>() | (ver << 16));

    public static NvApiInterop TryCreate()
    {
        var api = new NvApiInterop();
        try
        {
            if (!OperatingSystem.IsWindows()) return api;
            if (!NativeLibrary.TryLoad("nvapi64.dll", out api._libHandle)) return api;
            if (!NativeLibrary.TryGetExport(api._libHandle, "nvapi_QueryInterface", out var qiPtr)) return api;

            var qi = Marshal.GetDelegateForFunctionPointer<QueryInterfaceDelegate>(qiPtr);
            var initPtr = qi(ID_Initialize);
            var enumPtr = qi(ID_EnumPhysicalGPUs);
            if (initPtr == IntPtr.Zero || enumPtr == IntPtr.Zero) return api;

            var init = Marshal.GetDelegateForFunctionPointer<InitializeDelegate>(initPtr);
            if (init() != 0) return api;

            var enumGpus = Marshal.GetDelegateForFunctionPointer<EnumPhysicalGPUsDelegate>(enumPtr);
            var handles = new IntPtr[MAX_PHYSICAL_GPUS];
            if (enumGpus(handles, out var count) != 0 || count <= 0) return api;

            api._gpuHandle = handles[0];
            api.IsAvailable = true;

            api._getTach = TryBind<GetTachReadingDelegate>(qi, ID_GetTachReading);
            api._getThermal = TryBind<GetThermalSettingsDelegate>(qi, ID_GetThermalSettings);
            api._getCoolers = TryBind<GetCoolerSettingsDelegate>(qi, ID_GetCoolerSettings);
            api._setCoolers = TryBind<SetCoolerLevelsDelegate>(qi, ID_SetCoolerLevels);
            api._getModernFans = TryBind<ClientFanCoolersGetControlDelegate>(qi, ID_ClientFanCoolersGetControl);
            api._setModernFans = TryBind<ClientFanCoolersSetControlDelegate>(qi, ID_ClientFanCoolersSetControl);

            api.ProbeFanCoolers();
        }
        catch
        {
            api.IsAvailable = false;
        }
        return api;
    }

    private static T? TryBind<T>(QueryInterfaceDelegate qi, uint id) where T : Delegate
    {
        var ptr = qi(id);
        return ptr == IntPtr.Zero ? null : Marshal.GetDelegateForFunctionPointer<T>(ptr);
    }

    private void ProbeFanCoolers()
    {
        // Try modern RTX 20/30/40/50 API first
        if (_getModernFans is not null && _setModernFans is not null)
        {
            try
            {
                var ctrl = new FanCoolersControlV1
                {
                    Version = MakeVersion<FanCoolersControlV1>(1),
                    ReservedArray = new uint[8],
                    Items = CreateEmptyModernItems(),
                };
                if (_getModernFans(_gpuHandle, ref ctrl) == 0 && ctrl.Count > 0 && ctrl.Count <= MAX_FAN_COOLERS)
                {
                    _modernFanCount = (int)ctrl.Count;
                    _modernCoolerIds = new uint[_modernFanCount];
                    for (int i = 0; i < _modernFanCount; i++)
                    {
                        _modernCoolerIds[i] = ctrl.Items[i].CoolerId;
                    }
                    return;
                }
            }
            catch
            {
                _modernFanCount = 0;
            }
        }

        // Fallback to legacy CoolerSettings API
        if (_getCoolers is not null && _setCoolers is not null)
        {
            try
            {
                var settings = new CoolerSettingsV4
                {
                    Version = MakeVersion<CoolerSettingsV4>(4),
                    Cooler = new CoolerInfo[MAX_COOLERS],
                };
                if (_getCoolers(_gpuHandle, 0, ref settings) == 0 && settings.Count > 0 && settings.Count <= MAX_COOLERS)
                {
                    _coolerCount = (int)settings.Count;
                }
            }
            catch
            {
                _coolerCount = 0;
            }
        }
    }

    private static FanCoolerControlEntry[] CreateEmptyModernItems()
    {
        var arr = new FanCoolerControlEntry[MAX_FAN_COOLERS];
        for (int i = 0; i < arr.Length; i++)
        {
            arr[i].Reserved = new uint[8];
        }
        return arr;
    }

    public int? TryGetGpuTempC()
    {
        if (!IsAvailable || _getThermal is null) return null;
        try
        {
            var settings = new ThermalSettingsV2
            {
                Version = MakeVersion<ThermalSettingsV2>(2),
                Sensor = new ThermalSensor[MAX_THERMAL_SENSORS],
            };
            if (_getThermal(_gpuHandle, 0, ref settings) == 0 && settings.Count > 0)
            {
                var temp = settings.Sensor[0].CurrentTemp;
                if (temp > 0 && temp < 120) return temp;
            }
        }
        catch { /* ignore */ }
        return null;
    }

    public int? TryGetFanRpm()
    {
        if (!IsAvailable || _getTach is null) return null;
        try
        {
            if (_getTach(_gpuHandle, out var rpm) == 0 && rpm >= 0) return rpm;
        }
        catch { /* ignore */ }
        return null;
    }

    public bool TrySetFanPercent(int percent)
    {
        if (!SupportsFanControl) return false;
        var clamped = Math.Clamp(percent, 0, 100);

        if (_modernFanCount > 0 && _setModernFans is not null)
        {
            try
            {
                var ctrl = new FanCoolersControlV1
                {
                    Version = MakeVersion<FanCoolersControlV1>(1),
                    Count = (uint)_modernFanCount,
                    ReservedArray = new uint[8],
                    Items = CreateEmptyModernItems(),
                };
                for (int i = 0; i < _modernFanCount; i++)
                {
                    ctrl.Items[i].CoolerId = _modernCoolerIds[i];
                    ctrl.Items[i].Level = (uint)clamped;
                    ctrl.Items[i].ControlMode = 1; // manual
                }
                if (_setModernFans(_gpuHandle, ref ctrl) == 0) return true;
            }
            catch { /* fall through to legacy */ }
        }

        if (_coolerCount > 0 && _setCoolers is not null)
        {
            try
            {
                var levels = new CoolerLevelsV1
                {
                    Version = MakeVersion<CoolerLevelsV1>(1),
                    Cooler = new CoolerLevelEntry[MAX_COOLERS],
                };
                for (int i = 0; i < _coolerCount; i++)
                {
                    levels.Cooler[i].Level = clamped;
                    levels.Cooler[i].Policy = 1; // manual
                }
                if (_setCoolers(_gpuHandle, 0, ref levels) == 0) return true;
            }
            catch { /* ignore */ }
        }

        return false;
    }

    public bool TryRestoreAutoFan()
    {
        if (!SupportsFanControl) return false;

        if (_modernFanCount > 0 && _setModernFans is not null)
        {
            try
            {
                var ctrl = new FanCoolersControlV1
                {
                    Version = MakeVersion<FanCoolersControlV1>(1),
                    Count = (uint)_modernFanCount,
                    ReservedArray = new uint[8],
                    Items = CreateEmptyModernItems(),
                };
                for (int i = 0; i < _modernFanCount; i++)
                {
                    ctrl.Items[i].CoolerId = _modernCoolerIds[i];
                    ctrl.Items[i].Level = 0;
                    ctrl.Items[i].ControlMode = 0; // auto (driver default)
                }
                if (_setModernFans(_gpuHandle, ref ctrl) == 0) return true;
            }
            catch { /* fall through */ }
        }

        if (_coolerCount > 0 && _setCoolers is not null)
        {
            try
            {
                var levels = new CoolerLevelsV1
                {
                    Version = MakeVersion<CoolerLevelsV1>(1),
                    Cooler = new CoolerLevelEntry[MAX_COOLERS],
                };
                for (int i = 0; i < _coolerCount; i++)
                {
                    levels.Cooler[i].Level = 0;
                    levels.Cooler[i].Policy = 0x20; // NV_COOLER_POLICY_DEFAULT
                }
                if (_setCoolers(_gpuHandle, 0, ref levels) == 0) return true;
            }
            catch { /* ignore */ }
        }

        return false;
    }

    public void Dispose()
    {
        try
        {
            if (SupportsFanControl) TryRestoreAutoFan();
        }
        catch { /* ignore */ }
    }
}
